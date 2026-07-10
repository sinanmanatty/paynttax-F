export default function RightDrawer({ open, onClose, children }: any) {
  return (
    <div
      className={`fixed top-0 right-0 h-full w-96 bg-white shadow-lg transition-transform ${
        open ? "translate-x-0" : "translate-x-full"
      }`}
    >
      <div className="p-4 flex justify-between">
        <button onClick={onClose}>Close</button>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}
