import ImageGallery from '../ImageGallery';

export default function ImageGalleryExample() {
  const images = [
    'https://res.cloudinary.com/american-bath-group/image/upload/v1758641502/abg-graphics/original-images/produits-neptune/images/doors/misca/deco/Misca-door-1pc-ch-cr-astley-sh4834-deco.jpg',
    'https://res.cloudinary.com/american-bath-group/image/upload/v1761828581/abg-graphics/original-images/produits-neptune/images/doors/misca/crop/sh40-44/neptune-220538-misca-6mm-sh40-44-ch-cr-crop.jpg',
    'https://res.cloudinary.com/american-bath-group/image/upload/v1761828604/abg-graphics/original-images/produits-neptune/images/doors/misca/zoom/neptune-misca-header-zoom-ch-cl.jpg'
  ];

  return (
    <div className="max-w-xl p-6">
      <ImageGallery images={images} alt="Misca Shower Door" />
    </div>
  );
}
