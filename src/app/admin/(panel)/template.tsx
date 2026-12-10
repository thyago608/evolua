export default function PanelTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="duration-300 ease-out animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none">
      {children}
    </div>
  );
}
