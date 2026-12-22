import { Link } from "@tanstack/react-router";
import { ImageOff, ImageUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import placeholderImage from "/pump_img/36 125X100-400 C34 XXD.png";

/**
 * A pump's photo, or — when it has none — a faded sample pump picture with
 * "No photo yet" on top, so it never looks like this pump's own photo.
 * size "hero": Pump Detail summary (with an "Add photo" button when editId is given).
 * size "thumb": a small table thumbnail.
 */
export function PumpPhoto({
  src,
  alt,
  size = "hero",
  editId,
  className,
}: {
  src?: string | null;
  alt: string;
  size?: "hero" | "thumb";
  /** Pump id: shows an "Add photo" button (hero only) that opens Edit. */
  editId?: string;
  className?: string;
}) {
  const thumb = size === "thumb";
  if (src) {
    return (
      <div className={cn("flex items-center justify-center overflow-hidden bg-white", className)}>
        <img src={src} alt={alt} loading="lazy" className="max-h-full max-w-full object-contain" />
      </div>
    );
  }
  return (
    <div className={cn("relative flex items-center justify-center overflow-hidden bg-white", className)}>
      <img
        src={placeholderImage}
        alt=""
        aria-hidden
        loading="lazy"
        className="absolute inset-0 h-full w-full object-contain opacity-20 grayscale"
      />
      <div
        className={cn(
          "relative flex flex-col items-center text-center font-medium text-muted-foreground",
          thumb ? "gap-0.5 text-[10px] leading-tight" : "gap-2 p-4 text-sm",
        )}
      >
        <ImageOff className={thumb ? "h-4 w-4" : "h-7 w-7"} aria-hidden />
        {thumb ? "No photo" : "No photo yet"}
        {!thumb && editId && (
          <Button asChild variant="outline" size="sm" className="mt-1 gap-1.5 bg-white/90">
            <Link to="/pump/pump_detail_edit" search={{ id: editId }}>
              <ImageUp className="h-4 w-4" /> Add photo
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
