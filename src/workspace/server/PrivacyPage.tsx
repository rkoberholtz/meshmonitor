/**
 * Global Settings › Privacy & public access: what people without an account,
 * and search engines, can see. Admins see every row editable. Anyone else with
 * settings access sees the privacy rows view only and the hosted documents, as
 * today: a settings writer edits them (`PUT/DELETE /api/privacy/admin/documents`,
 * settings:write); a settings reader views them (settings:read), with no
 * Upload, Publish or Unpublish. Every other key here is one the server keeps
 * for admins (GLOBAL_ONLY_SETTINGS_KEYS). Server gates are unchanged.
 *
 * - Public-instance mode (#5156): today's main switch and its four redactions,
 *   saved as you go; the four are read-only while the main one is off.
 * - Privacy: noindex, the three disclosure links (saved trimmed on blur; on
 *   phone each opens a field, s13n7), and today's hosted documents through
 *   PrivacyDocumentsSection's own hook (Rule X): Write / Edit in a sheet,
 *   Upload file, Publish, Unpublish (no confirm today) in the row's ⋯.
 *
 * Mesh impact: none.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { ACCEPTED_EXTENSIONS, usePrivacyDocuments } from '../../components/settings/usePrivacyDocuments';
import { useSettings } from '../../contexts/SettingsContext';
import { PUBLIC_INSTANCE_SETTING_KEYS } from '../../utils/publicInstanceMode';
import { PRIVACY_DOCUMENT_SLUGS, PRIVACY_LINK_FALLBACK_LABEL, type PrivacyDocumentSlug } from '../../types/privacy';
import RowMenu from '../patterns/RowMenu';
import Sheet from '../patterns/Sheet';
import StateView from '../patterns/StateView';
import SettingGroup from '../settings/kit/SettingGroup';
import SettingRow from '../settings/kit/SettingRow';
import SettingText from '../settings/kit/SettingText';
import { SettingsCategoryContext, useReadOnly } from '../settings/kit/useFieldRegistry';
import { AutoToggle, CommitOnBlur, SavedLine } from '../settings/categories/autosave';
import { Warn } from '../settings/categories/RowParts';
import { useAutosaveSetting, useServerSettings } from '../settings/useAutosaveSetting';
import { useIsPhone } from '../shell/useIsPhone';
import ServerFrame from './ServerFrame';
import { useServerAccess } from './serverEntries';
import pages from '../settings/categories/SettingsPages.module.css';
import styles from './Server.module.css';

export default function PrivacyPage() {
  const { t } = useTranslation();
  const { isAdmin } = useServerAccess();
  return (
    <ServerFrame categoryId="security" title={t('workspace.server.nav.privacy')} scope={t('workspace.server.general_scope')} icon="security" gate="read">
      {isAdmin ? (
        <>
          <PrivacyGroup />
          <DocumentsGroup />
        </>
      ) : (
        <>
          {/* Privacy keys are admin-only on the server (GLOBAL_ONLY_SETTINGS_KEYS): a reader sees them, none can save. */}
          <SettingsCategoryContext.Provider value={{ categoryId: 'security', readOnly: true }}>
            <PrivacyGroup />
          </SettingsCategoryContext.Provider>
          <DocumentsGroup />
        </>
      )}
    </ServerFrame>
  );
}

function PrivacyGroup() {
  const { t } = useTranslation();
  const s = useSettings();
  return (
    <SettingGroup title={t('settings.privacy', 'Privacy')}>
      <AutoToggle
        k="noIndexEnabled"
        id="security.noIndexEnabled"
        label={t('settings.no_index_enabled', 'Discourage search engine & LLM indexing')}
        help={t('settings.no_index_description', 'When enabled, MeshMonitor adds an "X-Robots-Tag: noindex, nofollow" header to every response and serves a disallow-all /robots.txt, asking search engines and LLM crawlers not to index this dashboard. Both are advisory — a crawler must choose to honor them. The robots.txt body is served in addition to the header because some reverse proxies (e.g. Cloudflare tunnels) strip custom headers at the edge.')}
        parse={(raw) => raw === '1' || raw === 'true'}
        serialize={(v) => (v ? '1' : '0')}
        onSaved={s.setNoIndexEnabled}
      />
      <h3 className={styles.subTitle}>{t('settings.anon_mqtt_consent.title', 'Anonymous viewers')}</h3>
      <PublicInstanceRows />
      <h3 className={styles.subTitle}>{t('settings.privacy_disclosures', 'Disclosure links')}</h3>
      <p className={styles.cardPara}>
        {t('settings.privacy_disclosures_description', 'Shown in the sidebar footer, on the login page, and on public embed maps. Leave a field blank to render no link. Anything you host below overrides the matching URL here.')}
      </p>
      <UrlRow k="privacyPolicyUrl" label={t('settings.privacy_policy_url', 'Privacy policy URL')} placeholder="https://example.org/privacy" />
      <UrlRow k="termsOfServiceUrl" label={t('settings.terms_url', 'Terms of service URL')} placeholder="https://example.org/terms" />
      <UrlRow k="contactUrl" label={t('settings.contact_url', 'Contact URL')} placeholder="https://example.org/contact" />
      <p className={styles.cardPara}>{t('settings.privacy_url_help', 'Only http:// and https:// links are accepted — anything else is ignored rather than rendered.')}</p>
    </SettingGroup>
  );
}

const isOn = (raw: string | undefined) => raw === '1' || raw === 'true';
const notOff = (raw: string | undefined) => !(raw === '0' || raw === 'false');
const to01 = (v: boolean) => (v ? '1' : '0');

/** Today's public-instance switches: the main one (off by default) and its four redactions (on by default), editable only while it is on. */
function PublicInstanceRows() {
  const { t } = useTranslation();
  const k = PUBLIC_INSTANCE_SETTING_KEYS;
  // Today's warning: the CoT/TAK feed is not redacted.
  const cotOn = isOn(useServerSettings().data?.cotFeedEnabled);
  const subs: Array<[string, string]> = [
    [k.hideLongNames, t('settings.public_instance_hide_long_names', 'Hide long names (short name and node ID stay)')],
    [k.hidePublicKeys, t('settings.public_instance_hide_public_keys', 'Hide public keys')],
    [k.roundTimestamps, t('settings.public_instance_round_timestamps', 'Round times down to the hour')],
    [k.hideMessageText, t('settings.public_instance_hide_message_text', 'Hide message text')],
  ];
  return (
    <>
    <AutoToggle
      k={k.enabled}
      id={`security.${k.enabled}`}
      label={t('settings.public_instance_enabled', 'Public-instance mode')}
      help={t('settings.public_instance_description')}
      parse={isOn}
      serialize={to01}
      render={(on) => (
        <>
          {subs.map(([key, label]) => (
            <AutoToggle key={key} k={key} id={`security.${key}`} label={label} parse={notOff} serialize={to01} disabled={!on} />
          ))}
          {on && cotOn && <Warn>{t('settings.public_instance_cot_warning')}</Warn>}
        </>
      )}
    />
    {/* Classic's global switch: independent of public-instance mode, warning always shown. */}
    <AutoToggle
      k="allowAnonymousSend"
      id="security.allowAnonymousSend"
      label={t('settings.allow_anonymous_send')}
      parse={isOn}
      serialize={to01}
      render={() => <div className={pages.groupNote}><Warn>{t('settings.allow_anonymous_send_warning')}</Warn></div>}
    />
    </>
  );
}

/** A disclosure link, saved trimmed on blur or Enter. On phone the row shows its value and opens a field (s13n7). */
function UrlRow({ k, label, placeholder }: { k: string; label: string; placeholder: string }) {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const readOnly = useReadOnly();
  const [value, set, status] = useAutosaveSetting<string>(k, { commit: 'blur', parse: (raw) => raw ?? '', serialize: (v) => v.trim() });
  const [draft, setDraft] = useState<string | null>(null);
  const id = `security.${k}`;
  if (!isPhone) {
    return (
      <SettingRow id={id} label={label} stacked>
        <SavedLine status={status} />
        <CommitOnBlur status={status}>
          <SettingText value={value} onChange={set} placeholder={placeholder} />
        </CommitOnBlur>
      </SettingRow>
    );
  }
  return (
    <SettingRow id={id} label={label}>
      <SavedLine status={status} />
      <button type="button" className={pages.button} disabled={readOnly} onClick={() => setDraft(value)}>
        {value || t('workspace.server.url_hidden')}
        <UiIcon name="chevronRight" size={16} />
      </button>
      <Sheet open={draft !== null} onClose={() => setDraft(null)} title={label} side="bottom">
        <div className={styles.sheetBody} data-phone="">
          <input type="url" inputMode="url" className={pages.keyInput} aria-label={label} placeholder={placeholder} value={draft ?? ''} onChange={(e) => setDraft(e.target.value)} />
          <div className={styles.sheetActions} data-phone="">
            <button
              type="button"
              className={`${pages.button} ${pages.primary}`}
              onClick={() => {
                set(draft ?? '');
                status.commit();
                setDraft(null);
              }}
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </Sheet>
    </SettingRow>
  );
}

function DocumentsGroup() {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const { canWrite } = useServerAccess();
  const docs = usePrivacyDocuments();
  const name = (slug: PrivacyDocumentSlug) => t(`privacy.link.${slug}`, PRIVACY_LINK_FALLBACK_LABEL[slug]);
  return (
    <SettingGroup title={t('settings.privacy_hosted_documents', 'Documents hosted here')}>
      <p className={styles.cardPara}>
        {t('settings.privacy_hosted_documents_description', 'Write or upload a document and MeshMonitor serves it at /privacy/<name>, so you do not need somewhere else to host it. Saved in the database, so it is included in system backups.')}
      </p>
      {docs.error && (
        <p className={styles.cardPara} role="alert">
          <span className={pages.error}>{docs.error}</span>
        </p>
      )}
      {!docs.loaded ? (
        <StateView kind="loading" />
      ) : (
        PRIVACY_DOCUMENT_SLUGS.map((slug) => {
          const hosted = docs.docs[slug];
          return (
            <div key={slug} className={styles.docRow} data-phone={isPhone || undefined}>
              <span className={styles.docText}>
                <span className={styles.docName}>
                  {name(slug)} <span className={pages.infoHelp}>/privacy/{slug}</span>
                </span>
                <span className={pages.infoHelp}>
                  {hosted ? t('privacy.docs.hosted_status', 'Hosted here — overrides the URL above.') : t('privacy.docs.not_hosted_status', 'Not hosted. The URL above is used, if set.')}
                  {hosted && ` · ${t('workspace.server.doc_updated', { date: new Date(hosted.updatedAt).toLocaleDateString() })}`}
                </span>
              </span>
              <span className={styles.badge} data-tone={hosted ? 'on' : undefined}>
                {hosted ? t('workspace.server.doc_published') : t('workspace.server.doc_not_hosted')}
              </span>
              <button
                type="button"
                className={pages.button}
                aria-label={hosted ? t('workspace.server.doc_edit', { name: name(slug) }) : t('workspace.server.doc_write', { name: name(slug) })}
                onClick={() => docs.setOpenSlug(slug)}
              >
                {hosted ? t('common.edit', 'Edit') : t('privacy.docs.write', 'Write')}
              </button>
              {canWrite && hosted && (
                <RowMenu
                  label={t('workspace.server.doc_actions', { name: name(slug) })}
                  items={[{ key: 'unpublish', label: t('privacy.docs.unpublish', 'Unpublish'), icon: 'delete', danger: true, disabled: docs.busySlug === slug, onSelect: () => void docs.handleDelete(slug) }]}
                />
              )}
            </div>
          );
        })
      )}
      {docs.openSlug && <DocumentSheet slug={docs.openSlug} title={name(docs.openSlug)} docs={docs} canEdit={canWrite} />}
    </SettingGroup>
  );
}

/** Today's editor (title, Markdown, Upload file, Publish) in a sheet. */
function DocumentSheet({ slug, title, docs, canEdit }: { slug: PrivacyDocumentSlug; title: string; docs: ReturnType<typeof usePrivacyDocuments>; canEdit: boolean }) {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const draft = docs.draftFor(slug);
  const busy = docs.busySlug === slug;
  const dirty = docs.drafts[slug] !== undefined;
  const [file, setFile] = useState<HTMLInputElement | null>(null);
  return (
    <Sheet
      open
      onClose={() => docs.setOpenSlug(null)}
      title={title}
      footer={
        canEdit && (
          <div className={styles.sheetActions} data-phone={isPhone || undefined}>
            <input
              ref={setFile}
              type="file"
              accept={ACCEPTED_EXTENSIONS.join(',')}
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void docs.handleFile(slug, f);
                e.target.value = '';
              }}
            />
            <button type="button" className={pages.button} disabled={busy} onClick={() => file?.click()}>
              <UiIcon name="upload" size={16} />
              {t('privacy.docs.upload', 'Upload file')}
            </button>
            <button type="button" className={`${pages.button} ${pages.primary}`} disabled={busy || !dirty} onClick={() => void docs.handleSave(slug)}>
              {busy ? t('common.saving', 'Saving...') : t('privacy.docs.publish', 'Publish')}
            </button>
          </div>
        )
      }
    >
      <div className={styles.sheetBody} data-phone={isPhone || undefined}>
        {docs.error && <p className={pages.error} role="alert">{docs.error}</p>}
        <label className={styles.field}>
          <span className={pages.infoLabel}>{t('privacy.docs.title_label', 'Title')}</span>
          <input type="text" className={pages.keyInput} maxLength={255} disabled={!canEdit || busy} value={draft.title} onChange={(e) => docs.setDraft(slug, { title: e.target.value })} />
        </label>
        <label className={styles.field}>
          <span className={pages.infoLabel}>{t('privacy.docs.body_label', 'Document (Markdown)')}</span>
          <textarea
            className={styles.textarea}
            rows={14}
            disabled={!canEdit || busy}
            value={draft.content}
            placeholder={t('privacy.docs.body_placeholder', '# Privacy Policy\n\nWhat this instance collects, why, and who to contact.')}
            onChange={(e) => docs.setDraft(slug, { content: e.target.value })}
          />
        </label>
        <p className={pages.infoHelp}>
          {t('privacy.docs.markdown_help', 'Markdown only. HTML tags are not rendered — this is what keeps a hosted document from becoming a script on a page your anonymous visitors load.')}
        </p>
      </div>
    </Sheet>
  );
}
