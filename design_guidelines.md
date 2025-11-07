# Design Guidelines for Serial Number Lookup Application

## Design Approach

**Reference-Based + System Hybrid**: Drawing inspiration from Linear's clean typography and structured data presentation, combined with shadcn/ui component library for consistency and polish. The application prioritizes utility and clarity while maintaining visual appeal for product showcase pages.

## Core Design Elements

### Typography
- **Primary Font**: Inter or similar sans-serif from Google Fonts via CDN
- **Headings**: font-bold tracking-tight (Product names, section headers)
- **Body**: font-normal text-base leading-relaxed (Descriptions, specifications)
- **Labels**: text-sm font-medium text-muted-foreground (Spec labels, metadata)
- **Hierarchy**: Product name (text-3xl), Section headers (text-xl), Body (text-base), Labels (text-sm)

### Layout System
**Spacing Primitives**: Tailwind units of 2, 4, 6, 8, 12, 16, 24
- Component padding: p-6 or p-8
- Section spacing: space-y-8 or space-y-12
- Card gaps: gap-6
- Container max-width: max-w-7xl mx-auto px-4

### Component Library

**Serial Lookup Page (Landing)**
- Centered layout with max-w-md container
- Large search input with shadcn/ui Input component
- Prominent "Lookup" button using shadcn/ui Button (default variant)
- Optional: Recent lookups list below search
- Clean, focused single-column design

**Product Detail Page**
- Two-column layout on desktop (lg:grid-cols-2):
  - Left: Image gallery with main image + thumbnails
  - Right: Product info, specifications, actions
- Single column on mobile
- Breadcrumb navigation at top
- "New Search" button (variant="outline") in top-right

**Image Gallery**
- Main product image: aspect-video or aspect-square, rounded-lg border
- Thumbnail strip below: 4-6 thumbnails in horizontal scroll (flex overflow-x-auto gap-2)
- Thumbnails: w-20 h-20, rounded-md, cursor-pointer with hover:border-primary transition

**Product Information Section**
- Brand badge: shadcn/ui Badge component (variant="secondary")
- Product name: text-3xl font-bold mb-2
- SKU: text-sm text-muted-foreground
- Price (if applicable): text-2xl font-bold text-primary
- Description: text-base leading-relaxed text-muted-foreground mb-6

**Specifications Table**
- shadcn/ui Table component or custom grid
- Two-column layout: Label (font-medium) | Value
- Alternating row backgrounds (bg-muted/10) for readability
- Borders: border-b on rows

**Features List**
- Two-column grid on desktop (md:grid-cols-2)
- Each feature: flex items with checkmark icon (Heroicons check-circle)
- Icon: text-primary w-5 h-5
- Text: text-sm

**Downloadable Resources**
- Separate sections for Installation Guides and Spec Sheets
- Each file: Card component with document icon, filename, file type, size
- Download button: shadcn/ui Button (variant="ghost" size="sm")
- Layout: Grid (md:grid-cols-2) or stacked list

**Loading Skeleton**
- Use shadcn/ui Skeleton component
- Match layout of ProductDetail page
- Animated pulse effect
- Include skeleton for image, text blocks, table rows

**Error State**
- Centered card with max-w-md
- Alert icon (Heroicons exclamation-triangle) in text-destructive
- Error message: text-center text-muted-foreground
- Two buttons: "Retry" (default) and "New Search" (outline)
- Spacing: space-y-6

**Admin Page (FTP Sync)**
- Simple card layout with max-w-2xl
- Last sync timestamp display
- "Trigger FTP Sync" button (variant="default" size="lg")
- Status indicator during sync (shadcn/ui Progress component)
- Sync history table below

### Navigation
- Simple header: Logo/brand on left, "Admin" link on right
- Mobile: Sticky header with shadow on scroll
- Footer: Minimal with brand info, links

### Images
**Hero/Main Images**: 
- Product detail pages use large hero product images (not decorative backgrounds)
- Images should be high-quality product photography against white/neutral backgrounds
- Neptune shower doors: Lifestyle photos showing installed product
- Technical products: Clean product shots with detail zoom images
- Image sources: Use provided Cloudinary URLs structure or similar CDN

**Image Placement**:
- SerialLookup page: No hero image (focused utility)
- Product pages: Primary product image as visual anchor (left column on desktop)
- Image gallery: 3-4 images per product showing different angles/contexts
- Admin page: No decorative images

### Interactions
- Button hover: Subtle scale or background transitions (default shadcn/ui behavior)
- Card hover: border-primary/50 transition
- Thumbnail selection: border-2 border-primary
- No complex animations
- Focus states: Standard shadcn/ui focus rings

### Responsive Behavior
- Mobile-first approach
- Breakpoints: md (768px), lg (1024px)
- Stack all columns on mobile
- Collapsible specifications on mobile (shadcn/ui Accordion)
- Horizontal scroll for thumbnail gallery on mobile

### Color Philosophy
Layout and component structure focused on clean organization without specific color treatment. Rely on shadcn/ui's semantic color system (primary, secondary, muted, destructive) applied consistently throughout.