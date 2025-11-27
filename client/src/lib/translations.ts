import type { SupportedLocale } from "@/hooks/use-locale";

// Field name translations for specifications
export const FIELD_NAME_TRANSLATIONS: Record<string, Record<SupportedLocale, string>> = {
  "UPC": { "en-US": "UPC", "en-CA": "UPC", "fr-CA": "UPC" },
  "Product Length": { "en-US": "Product Length", "en-CA": "Product Length", "fr-CA": "Longueur du produit" },
  "Product Width": { "en-US": "Product Width", "en-CA": "Product Width", "fr-CA": "Largeur du produit" },
  "Product Height": { "en-US": "Product Height", "en-CA": "Product Height", "fr-CA": "Hauteur du produit" },
  "Product Depth": { "en-US": "Product Depth", "en-CA": "Product Depth", "fr-CA": "Profondeur du produit" },
  "Color": { "en-US": "Color", "en-CA": "Colour", "fr-CA": "Couleur" },
  "Material": { "en-US": "Material", "en-CA": "Material", "fr-CA": "Matériau" },
  "Weight": { "en-US": "Weight", "en-CA": "Weight", "fr-CA": "Poids" },
  "Finish": { "en-US": "Finish", "en-CA": "Finish", "fr-CA": "Finition" },
  "Style": { "en-US": "Style", "en-CA": "Style", "fr-CA": "Style" },
};

type TranslationKey =
  | "sku"
  | "serialNumber"
  | "afterSaleService"
  | "email"
  | "documents"
  | "warranty"
  | "maintenanceAndCare"
  | "additionalInformation"
  | "productSpecifications"
  | "warrantyInformation"
  | "technicalInformation"
  | "installationAndCare"
  | "viewWarrantyInformation"
  | "submitWarrantyClaim"
  | "viewMaintenanceInstructions"
  | "viewProductOnWebsite"
  | "localeEnUS"
  | "localeEnCA"
  | "localeFrCA"
  | "loadingProductDetails"
  | "productNotFound"
  | "productNotFoundMessage"
  | "checkSerialNumber"
  | "goToHomepage"
  | "tryAgain"
  | "previousImage"
  | "nextImage"
  | "productView"
  | "changeLanguage"
  | "imageOfCount";

type Translations = {
  [locale in SupportedLocale]: {
    [key in TranslationKey]: string;
  };
};

export const translations: Translations = {
  "en-US": {
    sku: "SKU",
    serialNumber: "Serial Number",
    afterSaleService: "After-sale service",
    email: "Email",
    documents: "Documents",
    warranty: "Warranty",
    maintenanceAndCare: "Maintenance and Care",
    additionalInformation: "Additional Information",
    productSpecifications: "Product Specifications",
    warrantyInformation: "Warranty Information",
    technicalInformation: "Technical Information",
    installationAndCare: "Installation & Care",
    viewWarrantyInformation: "View warranty information",
    submitWarrantyClaim: "Submit warranty claim",
    viewMaintenanceInstructions: "View maintenance and care instructions",
    viewProductOnWebsite: "View product on website",
    localeEnUS: "English (US)",
    localeEnCA: "English (CA)",
    localeFrCA: "Français (CA)",
    loadingProductDetails: "Loading product details...",
    productNotFound: "Product Not Found",
    productNotFoundMessage: "We couldn't find a product with serial number",
    checkSerialNumber: "Please check the serial number and try again, or contact support for assistance.",
    goToHomepage: "Go to Homepage",
    tryAgain: "Try Again",
    previousImage: "Previous image",
    nextImage: "Next image",
    productView: "Product view",
    changeLanguage: "Change language",
    imageOfCount: "of",
  },
  "en-CA": {
    sku: "SKU",
    serialNumber: "Serial Number",
    afterSaleService: "After-sale service",
    email: "Email",
    documents: "Documents",
    warranty: "Warranty",
    maintenanceAndCare: "Maintenance and Care",
    additionalInformation: "Additional Information",
    productSpecifications: "Product Specifications",
    warrantyInformation: "Warranty Information",
    technicalInformation: "Technical Information",
    installationAndCare: "Installation & Care",
    viewWarrantyInformation: "View warranty information",
    submitWarrantyClaim: "Submit warranty claim",
    viewMaintenanceInstructions: "View maintenance and care instructions",
    viewProductOnWebsite: "View product on website",
    localeEnUS: "English (US)",
    localeEnCA: "English (CA)",
    localeFrCA: "Français (CA)",
    loadingProductDetails: "Loading product details...",
    productNotFound: "Product Not Found",
    productNotFoundMessage: "We couldn't find a product with serial number",
    checkSerialNumber: "Please check the serial number and try again, or contact support for assistance.",
    goToHomepage: "Go to Homepage",
    tryAgain: "Try Again",
    previousImage: "Previous image",
    nextImage: "Next image",
    productView: "Product view",
    changeLanguage: "Change language",
    imageOfCount: "of",
  },
  "fr-CA": {
    sku: "SKU",
    serialNumber: "Numéro de série",
    afterSaleService: "Service après-vente",
    email: "Courriel",
    documents: "Documents",
    warranty: "Garantie",
    maintenanceAndCare: "Entretien",
    additionalInformation: "Informations supplémentaires",
    productSpecifications: "Spécifications du produit",
    warrantyInformation: "Informations sur la garantie",
    technicalInformation: "Informations techniques",
    installationAndCare: "Installation et entretien",
    viewWarrantyInformation: "Voir les informations de garantie",
    submitWarrantyClaim: "Soumettre une réclamation de garantie",
    viewMaintenanceInstructions: "Voir les instructions d'entretien",
    viewProductOnWebsite: "Voir le produit sur le site Web",
    localeEnUS: "English (US)",
    localeEnCA: "English (CA)",
    localeFrCA: "Français (CA)",
    loadingProductDetails: "Chargement des détails du produit...",
    productNotFound: "Produit non trouvé",
    productNotFoundMessage: "Nous n'avons pas trouvé de produit avec le numéro de série",
    checkSerialNumber: "Veuillez vérifier le numéro de série et réessayer, ou contactez le service d'assistance.",
    goToHomepage: "Aller à l'accueil",
    tryAgain: "Réessayer",
    previousImage: "Image précédente",
    nextImage: "Image suivante",
    productView: "Vue du produit",
    changeLanguage: "Changer de langue",
    imageOfCount: "de",
  },
};

export type { TranslationKey };
