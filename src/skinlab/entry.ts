/** Skin lab entry: `?compare=body|wear|fx` opens the before/after sheets (compare.ts), anything else the lab (main.ts). */
import './lab.css';

if (new URLSearchParams(location.search).has('compare')) void import('./compare');
else void import('./main');
