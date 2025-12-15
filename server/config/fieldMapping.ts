export interface FieldMapping {
  [section: string]: string[];
}

export const fieldMapping: FieldMapping = {
  "Product Specifications": [
    "Product Category",
    "UPC",
    "Product Length (in.)",
    "Product Width (in.)",
    "Product Height (in.)",
    "Bottom Bathing Well Length (in.)",
    "Bottom Bathing Well Width (in.)",
    "Deck Width (in.)",
  ],
  "Technical Information": [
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
  "Technical Drawing",
  "Tech Data Sheet",
  "Warranty Documentation",
  "Care Instructions",
  "Specification Sheet",
];
