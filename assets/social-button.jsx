  <svg width="112" height="52" style={{ position: 'absolute', left: 0, top: 0 }}>
    <defs>
      <linearGradient id="silk" x1="0%" y1="0%" x2="100%" y2="24%">
        <stop offset="0%" stopColor="#102312" />
        <stop offset="28%" stopColor="#35693f" />
        <stop offset="50%" stopColor="#203e50" />
        <stop offset="76%" stopColor="#315581" />
        <stop offset="100%" stopColor="#102312" />
      </linearGradient>
      <linearGradient id="edge">
        <stop offset="0%" stopColor="#f6ba9c" />
        <stop offset="52%" stopColor="#b7ccec" />
        <stop offset="100%" stopColor="#4c7fc0" />
      </linearGradient>
      <path id="pill" d="M26 3H99Q109 3 109 13V26A23 23 0 0 1 86 49H26A23 23 0 0 1 26 3Z" />
      <clipPath id="inside"><use href="#pill" /></clipPath>
    </defs>
    <g clipPath="url(#inside)">
      <rect id="wash" x="-56" width="224" height="52" fill="url(#silk)" />
    </g>
    <use href="#pill" fill="none" stroke="url(#edge)" strokeOpacity="0.62" />
  </svg>
