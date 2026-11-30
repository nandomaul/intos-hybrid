import type { ReactNode } from 'react';
import {
  MessageCircleMore,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Plus,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';

import type { AppLanguage } from '../types';

type PanelType = 'library' | 'search' | 'pinned' | null;

interface IconRailProps {
  activePanel: PanelType;
  language: AppLanguage;
  onPanelChange: (panel: PanelType) => void;
  onHome: () => void;
  onNewChat: () => void;
  onProfile: () => void;
  userInitials: string;
  profileImage?: string;
  offlineControl?: ReactNode;
}

export function IconRail({
  activePanel,
  language,
  onPanelChange,
  onHome,
  onNewChat,
  onProfile,
  userInitials,
  profileImage,
  offlineControl,
}: IconRailProps) {
  const indonesian = language === 'id';
  const historyLabel = indonesian ? 'Riwayat chat' : 'Chat history';
  const pinnedLabel = indonesian ? 'Chat disematkan' : 'Pinned chats';
  const newChatLabel = indonesian ? 'Chat baru' : 'New chat';
  const panelToggleLabel = activePanel
    ? indonesian ? 'Tutup panel riwayat' : 'Close history panel'
    : indonesian ? 'Buka panel riwayat' : 'Open history panel';
  const NavigationIcon = activePanel ? PanelLeftClose : PanelLeftOpen;
  const panelItems = [
    { panel: 'library', label: historyLabel, icon: MessageCircleMore },
    { panel: 'pinned', label: pinnedLabel, icon: Pin },
  ] as const;

  return (
    <aside className="icon-rail" aria-label={indonesian ? 'Navigasi utama' : 'Primary navigation'}>
      <div className="rail-top">
        <motion.button
          className="brand-mark"
          aria-label={indonesian ? 'Beranda INTOS' : 'INTOS home'}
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

        <motion.button className="rail-button" aria-label={newChatLabel} data-tooltip={newChatLabel} onClick={onNewChat} whileTap={{ scale: 0.84 }} whileHover={{ scale: 1.07 }}>
          <Plus size={20} />
        </motion.button>

        {panelItems.map(({ panel, label, icon: Icon }) => (
          <motion.button
            key={panel}
            className={`rail-button ${activePanel === panel ? 'is-active' : ''}`}
            aria-label={label}
            data-tooltip={label}
            aria-expanded={activePanel === panel}
            aria-controls="intos-chat-history"
            onClick={() => onPanelChange(activePanel === panel ? null : panel)}
            whileTap={{ scale: .84 }}
          >
            <Icon size={20} aria-hidden="true" />
          </motion.button>
        ))}
        {offlineControl}
      </div>

      <div className="rail-bottom">
        <motion.button
          className={`rail-button rail-button-muted ${activePanel ? 'is-active' : ''}`}
          aria-expanded={!!activePanel}
          aria-controls="intos-chat-history"
          aria-label={panelToggleLabel}
          data-tooltip={panelToggleLabel}
          onClick={() => onPanelChange(activePanel ? null : 'library')}
          whileTap={{ scale: .84 }}
        >
          <NavigationIcon size={20} aria-hidden="true" />
        </motion.button>
        <motion.button className="avatar-button" onClick={onProfile} aria-label={indonesian ? 'Buka profil' : 'Open profile'} whileTap={{ scale: 0.88 }} whileHover={{ scale: 1.04 }}>
          <span>{userInitials}</span>
          <img
            key={profileImage}
            src={profileImage || `${import.meta.env.BASE_URL}assets/profile/avatar.png`}
            alt=""
            onError={(event) => {
              event.currentTarget.style.display = 'none';
            }}
          />
        </motion.button>
      </div>
    </aside>
  );
}
