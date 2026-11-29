import {
  Compass,
  MessageCircleMore,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';

type PanelType = 'library' | 'search' | 'pinned' | null;

interface IconRailProps {
  activePanel: PanelType;
  exploreActive: boolean;
  onPanelChange: (panel: PanelType) => void;
  onHome: () => void;
  onExplore: () => void;
  onNewChat: () => void;
  onProfile: () => void;
  userInitials: string;
}

const items = [
  { id: 'library' as const, label: 'Chats and projects', icon: MessageCircleMore },
  { id: 'search' as const, label: 'Search', icon: Search },
  { id: 'pinned' as const, label: 'Pinned', icon: Pin },
];

export function IconRail({
  activePanel,
  exploreActive,
  onPanelChange,
  onHome,
  onExplore,
  onNewChat,
  onProfile,
  userInitials,
}: IconRailProps) {
  const NavigationIcon = activePanel ? PanelLeftClose : PanelLeftOpen;

  return (
    <aside className="icon-rail" aria-label="Primary navigation">
      <div className="rail-top">
        <motion.button
          className="brand-mark"
          aria-label="Intelligence OS home"
          onClick={onHome}
          whileTap={{ scale: 0.88 }}
          whileHover={{ scale: 1.04 }}
        >
          <span className="brand-mark-fallback"><Sparkles size={19} strokeWidth={1.9} /></span>
          <img
            src={`${import.meta.env.BASE_URL}assets/brand/logo-white.png`}
            alt="Intelligence OS"
            onLoad={(event) => {
              const fallback = event.currentTarget.previousElementSibling as HTMLElement | null;
              if (fallback) fallback.style.opacity = '0';
            }}
            onError={(event) => {
              event.currentTarget.style.display = 'none';
            }}
          />
        </motion.button>

        <motion.button className="rail-button" aria-label="New chat" data-tooltip="New chat" onClick={onNewChat} whileTap={{ scale: 0.84 }} whileHover={{ scale: 1.07 }}>
          <Plus size={20} />
        </motion.button>

        {items.map((item) => {
          const Icon = item.icon;
          const active = activePanel === item.id;
          return (
            <motion.button
              key={item.id}
              className={`rail-button ${active ? 'is-active' : ''}`}
              aria-label={item.label}
              data-tooltip={item.label}
              onClick={() => onPanelChange(active ? null : item.id)}
              whileTap={{ scale: 0.84 }}
              whileHover={{ scale: 1.07 }}
              layout
            >
              <Icon size={20} />
            </motion.button>
          );
        })}

        <motion.button
          className={`rail-button rail-button-muted ${exploreActive ? 'is-active' : ''}`}
          aria-label="Explore intelligence"
          data-tooltip="Explore"
          onClick={onExplore}
          whileTap={{ scale: 0.84 }}
          whileHover={{ scale: 1.07 }}
        >
          <Compass size={20} />
        </motion.button>
      </div>

      <div className="rail-bottom">
        <motion.button
          className={`rail-button rail-button-muted ${activePanel ? 'is-active' : ''}`}
          aria-label={activePanel ? 'Close navigation' : 'Open navigation'}
          data-tooltip={activePanel ? 'Close navigation' : 'Open navigation'}
          onClick={() => onPanelChange(activePanel ? null : 'library')}
          whileTap={{ scale: 0.84 }}
          whileHover={{ scale: 1.07 }}
          animate={{ rotate: activePanel ? 0 : 0 }}
        >
          <NavigationIcon size={19} />
        </motion.button>
        <motion.button className="avatar-button" onClick={onProfile} aria-label="Open profile" whileTap={{ scale: 0.88 }} whileHover={{ scale: 1.04 }}>
          <span>{userInitials}</span>
          <img
            src={`${import.meta.env.BASE_URL}assets/profile/avatar.png`}
            alt="Profile"
            onError={(event) => {
              event.currentTarget.style.display = 'none';
            }}
          />
        </motion.button>
      </div>
    </aside>
  );
}
