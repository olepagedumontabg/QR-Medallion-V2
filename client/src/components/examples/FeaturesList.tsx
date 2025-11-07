import FeaturesList from '../FeaturesList';

export default function FeaturesListExample() {
  const features = [
    '6mm Tempered Safety Glass',
    'Frameless Design',
    'Chrome Finish Hardware',
    'Reversible Installation',
    'Easy Clean Glass Coating',
    'Limited Lifetime Warranty'
  ];

  return (
    <div className="max-w-2xl p-6">
      <FeaturesList features={features} />
    </div>
  );
}
