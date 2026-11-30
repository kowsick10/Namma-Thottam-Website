import { useState } from 'react';
import { assetUrl, productEmoji } from '../utils/format';

const TINTS = ['bg-leaf-50', 'bg-earth-50', 'bg-amber-50', 'bg-lime-50', 'bg-orange-50', 'bg-emerald-50'];

/** Shows the uploaded product photo, or a soft illustrated tile when no photo has been uploaded yet. */
export default function ProductImage({ src, name, categoryIcon, className = '', emojiSize = 'text-5xl' }) {
  const [failed, setFailed] = useState(false);
  const url = assetUrl(src);
  if (url && !failed) {
    return (
      <img
        src={url}
        alt={name}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }
  const tint = TINTS[(name?.length || 0) % TINTS.length];
  return (
    <div className={`flex h-full w-full items-center justify-center ${tint} ${className}`} aria-label={name} role="img">
      <span className={`${emojiSize} drop-shadow-sm`}>{productEmoji(name, categoryIcon)}</span>
    </div>
  );
}
