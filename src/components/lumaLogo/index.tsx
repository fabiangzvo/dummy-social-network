import { useId } from "react";
import { Box, Flex } from "@chakra-ui/react";

interface LumaLogoProps {
  size?: number;
  showWordmark?: boolean;
  wordmarkSize?: string;
}

function LumaLogo({
  size = 28,
  showWordmark = false,
  wordmarkSize = "1.125rem",
}: LumaLogoProps) {
  const gradId = useId();

  return (
    <Flex align="center" gap="10px" display="inline-flex">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="8"
            y1="6"
            x2="56"
            y2="58"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FF785A" />
            <stop offset="55%" stopColor="#FF5A4E" />
            <stop offset="100%" stopColor="#E63F3B" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="16" fill={`url(#${gradId})`} />
        <path
          d="M20 19V39C20 42.3137 22.6863 45 26 45H45"
          stroke="#FFFFFF"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M40 16C40.55 21.1 42.9 23.45 48 24C42.9 24.55 40.55 26.9 40 32C39.45 26.9 37.1 24.55 32 24C37.1 23.45 39.45 21.1 40 16Z"
          fill="#FFFFFF"
        />
      </svg>

      {showWordmark && (
        <Box
          as="span"
          fontWeight={700}
          fontSize={wordmarkSize}
          letterSpacing="-0.03em"
          lineHeight={1}
          color="inherit"
        >
          Luma
        </Box>
      )}
    </Flex>
  );
}

export default LumaLogo;
