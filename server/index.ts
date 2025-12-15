import express, { type Request, Response, NextFunction } from "express";
import { auth, requiresAuth } from "express-openid-connect";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { startScheduledTasks } from "./services/scheduler";

const app = express();

// Auth0 configuration
// Priority: Custom BASE_URL > Deployment URL > Dev Domain > localhost
const baseURL = process.env.BASE_URL 
  || process.env.REPLIT_DEPLOYMENT_URL 
  || (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : null)
  || 'http://localhost:5000';

const authConfig = {
  authRequired: false,
  auth0Logout: true,
  secret: process.env.AUTH0_SECRET,
  baseURL,
  clientID: process.env.AUTH0_CLIENT_ID,
  clientSecret: process.env.AUTH0_CLIENT_SECRET,
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL,
  routes: {
    login: false,  // Disable default login route - we'll create a custom one
    logout: '/auth/logout',
    callback: '/callback',
  },
};

// Only enable Auth0 if credentials are configured
const authEnabled = authConfig.secret && authConfig.clientID && authConfig.clientSecret && authConfig.issuerBaseURL;
if (authEnabled) {
  app.use(auth(authConfig));
  log('Auth0 authentication enabled');
  
  // Custom login route that properly handles returnTo
  app.get('/auth/login', (req: Request, res: Response) => {
    const returnTo = (req.query.returnTo as string) || '/admin';
    // @ts-ignore - oidc is added by express-openid-connect
    return res.oidc.login({ returnTo });
  });
} else {
  log('Auth0 authentication disabled (missing credentials)');
}

// Role-checking middleware for admin routes
const ADMIN_ROLE = 'QR Medallion Admin';
const ROLE_NAMESPACE = 'https://medallion.americanbathgroup.com/roles';

function requiresRole(role: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    // @ts-ignore - oidc is added by express-openid-connect
    if (!req.oidc?.isAuthenticated()) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    
    // @ts-ignore
    const user = req.oidc.user;
    const roles = user?.[ROLE_NAMESPACE] || [];
    
    if (!roles.includes(role)) {
      return res.status(403).json({ 
        error: 'Access denied', 
        message: `This action requires the "${role}" role` 
      });
    }
    
    next();
  };
}

// Auth status endpoint - check if user is authenticated and has admin role
app.get('/api/auth/status', (req: Request, res: Response) => {
  // @ts-ignore
  const isAuthenticated = req.oidc?.isAuthenticated() || false;
  
  if (!isAuthenticated) {
    return res.json({ 
      isAuthenticated: false,
      isAdmin: false,
      user: null 
    });
  }
  
  // @ts-ignore
  const user = req.oidc.user;
  
  // Debug: log the full user object to see what claims are available
  log(`Auth0 user claims: ${JSON.stringify(user, null, 2)}`);
  
  const roles = user?.[ROLE_NAMESPACE] || [];
  const isAdmin = roles.includes(ADMIN_ROLE);
  
  log(`Checking for role "${ADMIN_ROLE}" in namespace "${ROLE_NAMESPACE}": found roles = ${JSON.stringify(roles)}, isAdmin = ${isAdmin}`);
  
  res.json({
    isAuthenticated: true,
    isAdmin,
    user: {
      name: user?.name,
      email: user?.email,
      picture: user?.picture,
      roles,
    }
  });
});

declare module 'http' {
  interface IncomingMessage {
    rawBody: unknown
  }
}
app.use(express.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
    
    // Start scheduled tasks (FTP import at 11 PM EST daily)
    startScheduledTasks();
  });
})();
