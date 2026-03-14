interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  variant?: "light" | "dark";
}

export function SocialbaseLogo({ className = "", size = "md", variant = "light" }: LogoProps) {
  const sizes = {
    sm: { text: "text-sm", tracking: "tracking-[0.25em]" },
    md: { text: "text-base", tracking: "tracking-[0.3em]" },
    lg: { text: "text-lg", tracking: "tracking-[0.35em]" },
  };

  const s = sizes[size];
  const color = variant === "light" ? "text-white" : "text-[#1a1a1a]";

  return (
    <div className={`flex items-center ${className}`}>
      <span className={`font-heading ${s.text} ${s.tracking} ${color} uppercase font-bold`}>
        Social<span className="text-primary">base</span>
      </span>
    </div>
  );
}
