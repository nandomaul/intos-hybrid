import { ArrowRight, X } from 'lucide-react';
import { motion } from 'motion/react';
import { TOOL_GROUPS } from '../data/toolCatalog';
import { groupLabel, t, toolLabel } from '../i18n';
import { appleSpring, popSpring } from '../motion';
import type { AppLanguage, ToolId } from '../types';

interface ExploreOverlayProps {
  language: AppLanguage;
  onClose: () => void;
  onOpenTool: (toolId: ToolId, fullView?: boolean) => void;
}

export function ExploreOverlay({ language, onClose, onOpenTool }: ExploreOverlayProps) {
  return (
    <motion.div className="explore-layer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2 }} onMouseDown={onClose}>
      <motion.section className="explore-panel" initial={{ opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.985 }} transition={appleSpring} onMouseDown={(event) => event.stopPropagation()}>
        <header>
          <div><span>{t(language, 'explore')}</span><h2>{t(language, 'exploreLead')}</h2></div>
          <motion.button onClick={onClose} whileTap={{ scale: 0.84 }} aria-label="Close explore"><X size={18} /></motion.button>
        </header>

        <div className="explore-content">
          <section className="explore-groups">
            {TOOL_GROUPS.map((group, index) => {
              const GroupIcon = group.icon;
              return (
                <motion.article key={group.id} className="explore-group" initial={{ opacity: 0, y: 12, scale: .99 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...appleSpring, delay: index * 0.045 }}>
                  <motion.button className="explore-group-head" onClick={() => onOpenTool(group.defaultTool)} whileTap={{ scale: 0.985 }}>
                    <span style={{ '--explore-accent': group.accent } as React.CSSProperties}><GroupIcon size={18} /></span>
                    <div><strong>{groupLabel(group.id, language)}</strong><small>{group.tools.length} {t(language, 'connectedViews')}</small></div><ArrowRight size={16} />
                  </motion.button>

                  <div className="explore-tool-list">
                    {group.tools.map((tool) => {
                      const ToolIcon = tool.icon;
                      return <motion.button key={tool.id} onClick={() => onOpenTool(tool.id, true)} whileHover={{ x: 4 }} whileTap={{ scale: 0.98 }} transition={popSpring}><ToolIcon size={15} /><span>{toolLabel(tool.id, language)}</span><small>{t(language, 'openDetail')}</small></motion.button>;
                    })}
                  </div>
                </motion.article>
              );
            })}
          </section>
        </div>
      </motion.section>
    </motion.div>
  );
}
