export default function Header({ table, name }: { table: number; name?: string }) {
  return (
    <header>
      <strong>MMT</strong>
      <span>
        Table {String(table).padStart(2, '0')}
        {name && ' · ' + name}
      </span>
    </header>
  );
}
