import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';

interface Specification {
  label: string;
  value: string;
}

interface SpecificationsTableProps {
  specifications: Specification[];
}

export default function SpecificationsTable({ specifications }: SpecificationsTableProps) {
  if (!specifications || specifications.length === 0) return null;

  return (
    <div className="rounded-lg border">
      <Table>
        <TableBody>
          {specifications.map((spec, index) => (
            <TableRow key={index} data-testid={`row-spec-${index}`}>
              <TableCell className="font-medium w-1/2" data-testid={`text-spec-label-${index}`}>
                {spec.label}
              </TableCell>
              <TableCell data-testid={`text-spec-value-${index}`}>
                {spec.value}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
