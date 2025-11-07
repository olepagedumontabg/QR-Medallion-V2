import SpecificationsTable from '../SpecificationsTable';

export default function SpecificationsTableExample() {
  const specs = [
    { label: 'Door Width', value: '40-44 inches' },
    { label: 'Glass Thickness', value: '6mm tempered' },
    { label: 'Finish', value: 'Chrome' },
    { label: 'Glass Type', value: 'Clear' },
    { label: 'Installation Type', value: 'Frameless' },
  ];

  return (
    <div className="max-w-2xl p-6">
      <SpecificationsTable specifications={specs} />
    </div>
  );
}
