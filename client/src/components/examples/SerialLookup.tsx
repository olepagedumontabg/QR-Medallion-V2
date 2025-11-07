import SerialLookup from '../SerialLookup';

export default function SerialLookupExample() {
  return (
    <SerialLookup
      onLookup={(serial) => console.log('Looking up serial:', serial)}
    />
  );
}
