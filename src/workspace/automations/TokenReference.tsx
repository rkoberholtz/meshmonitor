/**
 * The message tokens a Meshtastic built-in's templates take (14-05): today's
 * reference (AutomationTab's) in a sheet, behind a button in the page's head.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { buildMeshtasticTokenGroups } from '../../components/meshtasticAutomationTokens';
import Sheet from '../patterns/Sheet';
import styles from '../meshcore/McTools.module.css';

export function TokensButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={styles.button} onClick={() => setOpen(true)}>
        <UiIcon name="code" size={16} />
        {t('workspace.automations.tokens')}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('automation.tokens.title', 'Available message tokens')}>
        <TokenReference />
      </Sheet>
    </>
  );
}

/** Today's token reference (AutomationTab's), on the kit. */
function TokenReference() {
  const { t } = useTranslation();
  const groups = buildMeshtasticTokenGroups({
    replyTitle: t('automation.tokens.reply_title', 'When replying (Auto-Acknowledge, Auto-Responder)'),
    replyNote: t('automation.tokens.reply_note', 'Resolved from the message that triggered the reply.'),
    globalTitle: t('automation.tokens.global_title', 'Available everywhere'),
    globalNote: t('automation.tokens.global_note', 'Also work in Auto-Announce and Auto-Welcome.'),
  });
  return (
    <div className={styles.sheet}>
      <p className={styles.muted}>
        {t('automation.tokens.intro', 'These placeholders are substituted in the message templates below. Reply tokens only expand when responding to a received message.')}
      </p>
      {groups.map((g) => (
        <section key={g.title} className={styles.section} aria-label={g.title}>
          <h3 className={styles.sectionTitle}>{g.title}</h3>
          {g.note && <p className={styles.muted}>{g.note}</p>}
          <dl className={styles.kv}>
            {g.tokens.map((tk) => (
              <div key={tk.token} className={styles.kvRow}>
                <dt className={`${styles.kvLabel} ${styles.mono}`}>{tk.token}</dt>
                <dd className={styles.kvValue}>{tk.description}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
