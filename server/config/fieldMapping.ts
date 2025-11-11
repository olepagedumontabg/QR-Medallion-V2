export interface FieldMapping {
  [section: string]: string[];
}

export const fieldMapping: FieldMapping = {
  "Product Specifications": [
    "Product Name",
    "Sellable Part Number",
    "Product Length (in.)",
    "Product Width (in.)",
    "Product Height (in.)",
  ],
  "Technical Information": [
    "Bottom Bathing Well Length (in.)",
    "Bottom Bathing Well Width (in.)",
    "Deck Width (in.)",
  ],
  "Installation & Care": [
  ],
  "Warranty Information": [
  ],
  "Additional Information": [
  ],
};

export const assetFields = [
  "Lifestyle Image",
  "Crop Image",
  "Alternative Image 01",
  "Alternative Image 02",
  "Alternative Image 03",
];

export const documentFields = [
  "Installation Guides",
  "Warranty Documentation",
  "Care Instructions",
  "Specification Sheet",
];
