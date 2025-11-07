import ProductDetail from '../ProductDetail';

export default function ProductDetailExample() {
  const product = {
    id: 'SN-2024-001',
    name: 'Misca 6mm Frameless Shower Door',
    sku: 'SH40-44-CH-CR',
    brand: 'Neptune',
    price: '$1,249.99',
    images: [
      'https://res.cloudinary.com/american-bath-group/image/upload/v1758641502/abg-graphics/original-images/produits-neptune/images/doors/misca/deco/Misca-door-1pc-ch-cr-astley-sh4834-deco.jpg',
      'https://res.cloudinary.com/american-bath-group/image/upload/v1761828581/abg-graphics/original-images/produits-neptune/images/doors/misca/crop/sh40-44/neptune-220538-misca-6mm-sh40-44-ch-cr-crop.jpg',
      'https://res.cloudinary.com/american-bath-group/image/upload/v1761828604/abg-graphics/original-images/produits-neptune/images/doors/misca/zoom/neptune-misca-header-zoom-ch-cl.jpg'
    ],
    description: 'The Misca frameless shower door combines elegant design with superior functionality. Featuring 6mm tempered glass and chrome finish, this door brings a modern, luxurious touch to any bathroom.',
    specifications: [
      { label: 'Door Width', value: '40-44 inches' },
      { label: 'Glass Thickness', value: '6mm tempered' },
      { label: 'Finish', value: 'Chrome' },
      { label: 'Glass Type', value: 'Clear' },
      { label: 'Installation Type', value: 'Frameless' },
      { label: 'Door Style', value: 'Pivot' },
      { label: 'Water Protection', value: 'Yes' },
      { label: 'Height', value: '72 inches' }
    ],
    guides: [
      { name: 'Installation Manual', type: 'PDF', size: '2.8 MB' },
      { name: 'Measurement Guide', type: 'PDF', size: '1.5 MB' },
      { name: 'Care & Maintenance', type: 'PDF', size: '900 KB' }
    ],
    specSheets: [
      { name: 'Technical Specifications', type: 'PDF', size: '1.1 MB' },
      { name: 'Warranty Information', type: 'PDF', size: '650 KB' }
    ],
    features: [
      '6mm Tempered Safety Glass',
      'Frameless Design',
      'Chrome Finish Hardware',
      'Reversible Installation',
      'Easy Clean Glass Coating',
      'Limited Lifetime Warranty'
    ]
  };

  return (
    <ProductDetail
      product={product}
      onNewSearch={() => console.log('New search clicked')}
    />
  );
}
