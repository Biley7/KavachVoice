interface KavachLogoProps {
  className?: string;
}

/** Transparent, shield-only KavachVoice mark. */
export function KavachLogo({ className = "" }: KavachLogoProps) {
  return (
    <svg
      aria-label="KavachVoice shield"
      role="img"
      viewBox="0 0 200 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M100 4C126 25 156 39 188 43C193 82 192 125 178 159C164 191 136 208 100 218C64 208 36 191 22 159C8 125 7 82 12 43C44 39 74 25 100 4Z"
        fill="#0D253F"
      />
      <path
        d="M100 20C125 40 151 51 176 55C179 91 177 124 164 153C151 179 127 194 100 202C73 194 49 179 36 153C23 124 21 91 24 55C49 51 75 40 100 20Z"
        fill="#FAFAF9"
      />
      <path
        d="M100 20C125 40 151 51 176 55C179 91 177 124 164 153C151 179 127 194 100 202C73 194 49 179 36 153C23 124 21 91 24 55C49 51 75 40 100 20Z"
        stroke="#0E8A7D"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M100 27C108 34 118 38 128 40C128 57 119 69 100 77C81 69 72 57 72 40C82 38 92 34 100 27Z"
        fill="#E5951A"
      />

      <g strokeLinecap="round" strokeWidth="4">
        <path d="M47 91C36 105 33 120 35 137" stroke="#0E8A7D" />
        <path d="M58 99C50 110 48 122 50 135" stroke="#E5951A" />
        <path d="M68 107C63 115 62 123 64 131" stroke="#0E8A7D" />
        <path d="M153 91C164 105 167 120 165 137" stroke="#0E8A7D" />
        <path d="M142 99C150 110 152 122 150 135" stroke="#E5951A" />
        <path d="M132 107C137 115 138 123 136 131" stroke="#0E8A7D" />
      </g>

      <path
        d="M78 91C78 78.85 87.85 69 100 69C112.15 69 122 78.85 122 91V126C122 138.15 112.15 148 100 148C87.85 148 78 138.15 78 126V91Z"
        fill="#0D253F"
      />
      <path
        d="M82 91C82 81.06 90.06 73 100 73C109.94 73 118 81.06 118 91V108H82V91Z"
        fill="#E5951A"
      />
      <g stroke="#0D253F" strokeLinecap="round" strokeWidth="3">
        <path d="M83 92H96" />
        <path d="M104 92H117" />
        <path d="M83 100H96" />
        <path d="M104 100H117" />
        <path d="M83 108H96" />
        <path d="M104 108H117" />
      </g>
      <path
        d="M74 100V126C74 140.36 85.64 152 100 152C114.36 152 126 140.36 126 126V100"
        stroke="#0D253F"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M97 151V165H103V151H97Z" fill="#0D253F" />
      <path d="M88 165H112C117.52 165 122 169.48 122 175H78C78 169.48 82.48 165 88 165Z" fill="#0D253F" />
    </svg>
  );
}
