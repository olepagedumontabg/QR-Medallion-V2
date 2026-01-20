import type { SupportedLocale } from "@/hooks/use-locale";

// Field name translations for specifications
export const FIELD_NAME_TRANSLATIONS: Record<string, Record<SupportedLocale, string>> = {
  "UPC": { "en-US": "UPC", "en-CA": "UPC", "fr-CA": "UPC" },
  "Product Length": { "en-US": "Product Length", "en-CA": "Product Length", "fr-CA": "Longueur du produit" },
  "Product Width": { "en-US": "Product Width", "en-CA": "Product Width", "fr-CA": "Largeur du produit" },
  "Product Height": { "en-US": "Product Height", "en-CA": "Product Height", "fr-CA": "Hauteur du produit" },
  "Product Depth": { "en-US": "Product Depth", "en-CA": "Product Depth", "fr-CA": "Profondeur du produit" },
  "Color": { "en-US": "Color", "en-CA": "Colour", "fr-CA": "Couleur" },
  "Material": { "en-US": "Material", "en-CA": "Material", "fr-CA": "Matériel" },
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
  | "reviews"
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
  | "imageOfCount"
  | "replacementParts"
  | "viewCart"
  | "partsCart"
  | "cartEmpty"
  | "itemsInCart"
  | "noItemsInCart"
  | "optional"
  | "qty"
  | "addToCart"
  | "clearCart"
  | "includedParts"
  | "optionalParts"
  | "explodedDiagram"
  | "partsDiagram"
  | "noDiagramAvailable"
  | "defaultQty"
  | "page";

// Document type translations for the Documents section
export const DOCUMENT_TYPE_TRANSLATIONS: Record<string, Record<SupportedLocale, string>> = {
  "Installation Guides": { "en-US": "Installation Guides", "en-CA": "Installation Guides", "fr-CA": "Guides d'installation" },
  "Installation Guide": { "en-US": "Installation Guide", "en-CA": "Installation Guide", "fr-CA": "Guide d'installation" },
  "Tech Data Sheet": { "en-US": "Tech Data Sheet", "en-CA": "Tech Data Sheet", "fr-CA": "Fiche technique" },
  "Tech Data Sheets": { "en-US": "Tech Data Sheets", "en-CA": "Tech Data Sheets", "fr-CA": "Fiches techniques" },
  "Technical Drawing": { "en-US": "Technical Drawing", "en-CA": "Technical Drawing", "fr-CA": "Dessin technique" },
  "Technical Drawings": { "en-US": "Technical Drawings", "en-CA": "Technical Drawings", "fr-CA": "Dessins techniques" },
  "Specification Sheet": { "en-US": "Specification Sheet", "en-CA": "Specification Sheet", "fr-CA": "Fiche de spécifications" },
  "Specification Sheets": { "en-US": "Specification Sheets", "en-CA": "Specification Sheets", "fr-CA": "Fiches de spécifications" },
  "User Manual": { "en-US": "User Manual", "en-CA": "User Manual", "fr-CA": "Manuel d'utilisation" },
  "User Manuals": { "en-US": "User Manuals", "en-CA": "User Manuals", "fr-CA": "Manuels d'utilisation" },
  "Care Instructions": { "en-US": "Care Instructions", "en-CA": "Care Instructions", "fr-CA": "Instructions d'entretien" },
  "Warranty Information": { "en-US": "Warranty Information", "en-CA": "Warranty Information", "fr-CA": "Informations de garantie" },
};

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
    reviews: "Reviews",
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
    replacementParts: "Replacement Parts",
    viewCart: "View Cart",
    partsCart: "Parts Cart",
    cartEmpty: "Your cart is empty",
    itemsInCart: "items in cart",
    noItemsInCart: "No items in your cart yet",
    optional: "Optional",
    qty: "Qty",
    addToCart: "Add to Cart",
    clearCart: "Clear Cart",
    includedParts: "Included Parts",
    optionalParts: "Optional Parts (Sold Separately)",
    explodedDiagram: "Exploded Diagram",
    partsDiagram: "Parts Diagram",
    noDiagramAvailable: "No diagram available for this product",
    defaultQty: "Default quantity",
    page: "Page",
  },
  "en-CA": {
    sku: "SKU",
    serialNumber: "Serial Number",
    afterSaleService: "After-sale service",
    email: "Email",
    documents: "Documents",
    warranty: "Warranty",
    reviews: "Reviews",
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
    replacementParts: "Replacement Parts",
    viewCart: "View Cart",
    partsCart: "Parts Cart",
    cartEmpty: "Your cart is empty",
    itemsInCart: "items in cart",
    noItemsInCart: "No items in your cart yet",
    optional: "Optional",
    qty: "Qty",
    addToCart: "Add to Cart",
    clearCart: "Clear Cart",
    includedParts: "Included Parts",
    optionalParts: "Optional Parts (Sold Separately)",
    explodedDiagram: "Exploded Diagram",
    partsDiagram: "Parts Diagram",
    noDiagramAvailable: "No diagram available for this product",
    defaultQty: "Default quantity",
    page: "Page",
  },
  "fr-CA": {
    sku: "SKU",
    serialNumber: "Numéro de série",
    afterSaleService: "Service après-vente",
    email: "Courriel",
    documents: "Documents",
    warranty: "Garantie",
    reviews: "Avis",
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
    replacementParts: "Pièces de rechange",
    viewCart: "Voir le panier",
    partsCart: "Panier de pièces",
    cartEmpty: "Votre panier est vide",
    itemsInCart: "articles dans le panier",
    noItemsInCart: "Aucun article dans votre panier",
    optional: "Optionnel",
    qty: "Qté",
    addToCart: "Ajouter au panier",
    clearCart: "Vider le panier",
    includedParts: "Pièces incluses",
    optionalParts: "Pièces optionnelles (vendues séparément)",
    explodedDiagram: "Schéma éclaté",
    partsDiagram: "Schéma des pièces",
    noDiagramAvailable: "Aucun schéma disponible pour ce produit",
    defaultQty: "Quantité par défaut",
    page: "Page",
  },
};

export type { TranslationKey };
