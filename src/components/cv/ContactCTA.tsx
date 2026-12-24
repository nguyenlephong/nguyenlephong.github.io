'use client'
import { useRef } from 'react'
import { useTranslations } from 'next-intl'
import { LuCheck, LuCopy } from 'react-icons/lu'
import { APP_ROUTE } from '@/app/app.const'
import { email, social } from '@/content/social'
import { track } from '@/lib/analytics'
import { BriefButton, FitButton } from '@/components/fit/FitTrigger'
import { useCopyEmail } from '@/components/useCopyEmail'

interface ContactCTAProps {
  /** Passed from the server page so the number never ships in a client chunk. */
  phone: string
}

export default function ContactCTA({ phone }: ContactCTAProps) {
  const t = useTranslations('CTA')
  const addressRef = useRef<HTMLAnchorElement>(null)
  const [copyState, copyEmail] = useCopyEmail(email, 'cta', () => addressRef.current)

  return (
    <section className="cta" aria-labelledby="cta-title" data-copy={copyState}>
      <h2 id="cta-title" className="cv-section-title cta-title">
        {t('title')}
      </h2>

      <dl className="cta-spec">
        <div className="cta-row">
          <dt>{t('openToLabel')}</dt>
          <dd>{t('openTo')}</dd>
        </div>
        <div className="cta-row">
          <dt>{t('whereLabel')}</dt>
          <dd>{t('where')}</dd>
        </div>
        <div className="cta-row cta-row-email">
          <dt>{t('emailLabel')}</dt>
          <dd>
            <svg className="cta-port" viewBox="0 0 40 12" aria-hidden="true" focusable="false">
              <path d="M0 6H31" />
              <circle cx="35" cy="6" r="4" />
            </svg>
            <a
              ref={addressRef}
              href={`mailto:${email}`}
              className="cta-address"
              onClick={() => track('cv_contact_click', { channel: 'email', source: 'cta' })}
            >
              {email}
            </a>
            <button type="button" className="btn btn-primary btn-sm cta-copy" onClick={copyEmail}>
              <span className="cta-copy-label" aria-hidden={copyState === 'copied'}>
                <LuCopy size={14} aria-hidden="true" /> {t('copyEmail')}
              </span>
              <span className="cta-copy-label cta-copy-done" aria-hidden={copyState !== 'copied'}>
                <LuCheck size={14} aria-hidden="true" /> {t('copied')}
              </span>
            </button>
            <p className="cta-copy-status" role="status" aria-live="polite">
              {copyState === 'copied' && t('copiedStatus')}
              {copyState === 'failed' && t('copyFailed')}
            </p>
          </dd>
        </div>
        <div className="cta-row">
          <dt>{t('phoneLabel')}</dt>
          <dd>
            <a
              href={`tel:+${phone.replace(/\D/g, '')}`}
              className="cta-link"
              onClick={() => track('cv_contact_click', { channel: 'phone', source: 'cta' })}
            >
              {phone}
            </a>
          </dd>
        </div>
        <div className="cta-row">
          <dt>{t('linksLabel')}</dt>
          <dd className="cta-links">
            <a
              href={social.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="cta-link"
              onClick={() => track('cv_social_click', { platform: 'linkedin', source: 'cta' })}
            >
              {t('linkedin')}
            </a>
            <a
              href={social.github}
              target="_blank"
              rel="noopener noreferrer"
              className="cta-link"
              onClick={() => track('cv_social_click', { platform: 'github', source: 'cta' })}
            >
              {t('github')}
            </a>
            <a
              href={APP_ROUTE.CV_PDF}
              target="_blank"
              rel="noopener noreferrer"
              className="cta-link"
              onClick={() => track('cv_resume_download', { source: 'cta' })}
            >
              {t('resumePdf')}
            </a>
          </dd>
        </div>
        <div className="cta-row">
          <dt>{t('teamLabel')}</dt>
          <dd className="cta-links">
            <FitButton source="contact" className="btn btn-ghost btn-sm">
              {t('fitCheck')}
            </FitButton>
            <BriefButton
              className="btn btn-ghost btn-sm"
              label={t('copyBrief')}
              copied={t('briefCopied')}
              failed={t('briefFailed')}
            />
          </dd>
        </div>
      </dl>
    </section>
  )
}
