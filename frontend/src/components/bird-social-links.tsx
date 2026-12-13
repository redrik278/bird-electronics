'use client';
import {usePreferences} from './presentation-preferences';
/** bird-v40 localized social heading */
import styles from './bird-social-links.module.css';

/** Official Bird Electronics social destinations. External links open in a new tab. */
const profiles = {
  facebook: 'https://www.facebook.com/birdelectronics/',
  instagram: 'https://www.instagram.com/bird.emart/',
  tiktok: 'https://www.tiktok.com/@birdemart',
  youtube: 'https://www.youtube.com/@Birdelectronics2025',
} as const;

function FacebookIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
    <path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.03 1.79-4.7 4.53-4.7 1.31 0 2.69.24 2.69.24v2.98h-1.53c-1.49 0-1.95.93-1.95 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07Z"/>
  </svg>;
}
function InstagramIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="18" cy="6.5" r="1" fill="currentColor" stroke="none"/>
  </svg>;
}
function TikTokIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
    <path d="M16.5 1h-4.1v14.65a3.55 3.55 0 1 1-3.15-3.52V8.02a7.65 7.65 0 1 0 7.25 7.63V8.1a9.35 9.35 0 0 0 5.35 1.62V5.65A5.5 5.5 0 0 1 16.5 1Z"/>
  </svg>;
}
function YouTubeIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">
    <path d="M22.58 6.01a2.8 2.8 0 0 0-1.97-1.97C18.88 3.58 12 3.58 12 3.58s-6.88 0-8.61.46A2.8 2.8 0 0 0 1.42 6.01C.96 7.74.96 12 .96 12s0 4.26.46 5.99a2.8 2.8 0 0 0 1.97 1.97c1.73.46 8.61.46 8.61.46s6.88 0 8.61-.46a2.8 2.8 0 0 0 1.97-1.97c.46-1.73.46-5.99.46-5.99s0-4.26-.46-5.99ZM9.75 15.45v-6.9L15.75 12l-6 3.45Z"/>
  </svg>;
}

export function BirdSocialLinks() {
  const {t}=usePreferences();
  return <div className={styles.group}>
    <p className={styles.heading}>{t("Follow Bird Electronics")}</p>
    <nav className={styles.icons} aria-label="Bird Electronics social media">
      <a className={styles.facebook} href={profiles.facebook} aria-label="Facebook — Bird Electronics (opens in a new tab)" title="Facebook" target="_blank" rel="noopener noreferrer"><FacebookIcon/></a>
      <a className={styles.instagram} href={profiles.instagram} aria-label="Instagram — Bird Electronics (opens in a new tab)" title="Instagram" target="_blank" rel="noopener noreferrer"><InstagramIcon/></a>
      <a className={styles.tiktok} href={profiles.tiktok} aria-label="TikTok — Bird Electronics (opens in a new tab)" title="TikTok" target="_blank" rel="noopener noreferrer"><TikTokIcon/></a>
      <a className={styles.youtube} href={profiles.youtube} aria-label="YouTube — Bird Electronics (opens in a new tab)" title="YouTube" target="_blank" rel="noopener noreferrer"><YouTubeIcon/></a>
    </nav>
  </div>;
}
