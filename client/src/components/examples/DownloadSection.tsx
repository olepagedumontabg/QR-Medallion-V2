import DownloadSection from '../DownloadSection';

export default function DownloadSectionExample() {
  const files = [
    { name: 'Installation Manual', type: 'PDF', size: '2.8 MB' },
    { name: 'Measurement Guide', type: 'PDF', size: '1.5 MB' },
    { name: 'Care & Maintenance', type: 'PDF', size: '900 KB' }
  ];

  return (
    <div className="max-w-2xl p-6">
      <DownloadSection title="Installation Guides" files={files} />
    </div>
  );
}
