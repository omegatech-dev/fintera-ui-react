
import HeaderBar from "./HeaderBar";

interface HeaderOneProps {
  handleSidebar: () => void;
  sidebarOpen?: boolean;
  onOpenShortcuts: () => void;
}

function HeaderOne({ handleSidebar, sidebarOpen, onOpenShortcuts }: HeaderOneProps) {
  return (
    <HeaderBar
      handleSidebar={handleSidebar}
      sidebarOpen={sidebarOpen}
      onOpenShortcuts={onOpenShortcuts}
    />
  );
}

export default HeaderOne;
