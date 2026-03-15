import { useState, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Upload, Sparkles, Loader2, Image, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";
import { useToast } from "@/hooks/use-toast";

interface LogoUploadStepProps {
  logoUrl: string | null;
  onLogoChange: (url: string | null) => void;
  brandName: string;
  industry: string;
  onExtractedColors: (colors: any) => void;
}

export function LogoUploadStep({ logoUrl, onLogoChange, brandName, industry, onExtractedColors }: LogoUploadStepProps) {
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [logoStyle, setLogoStyle] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const fileName = `uploads/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("brand-logos").upload(fileName, file);
      if (error) throw error;

      const { data: urlData } = supabase.storage.from("brand-logos").getPublicUrl(fileName);
      onLogoChange(urlData.publicUrl);

      // Extract colors automatically
      setExtracting(true);
      const { data, error: fnError } = await invokeSupabaseFunction("extract-logo-colors", {
        imageUrl: urlData.publicUrl,
      });
      if (!fnError && data?.colors) {
        onExtractedColors(data.colors);
        toast({ title: "Colori estratti dal logo!", description: "La palette è stata generata automaticamente." });
      }
    } catch (err: any) {
      toast({ title: "Errore upload", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
      setExtracting(false);
    }
  };

  const handleGenerate = async () => {
    if (!brandName) {
      toast({ title: "Inserisci prima il nome del brand", variant: "destructive" });
      return;
    }
    setGenerating(true);
    try {
      const { data, error } = await invokeSupabaseFunction("generate-logo", {
        brandName, industry, style: logoStyle || "modern, minimal, professional",
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      onLogoChange(data.logoUrl);

      // Extract colors from generated logo
      setExtracting(true);
      const { data: colorsData, error: colorsErr } = await invokeSupabaseFunction("extract-logo-colors", {
        imageUrl: data.logoUrl,
      });
      if (!colorsErr && colorsData?.colors) {
        onExtractedColors(colorsData.colors);
        toast({ title: "Logo generato e colori estratti!" });
      } else {
        toast({ title: "Logo generato!" });
      }
    } catch (err: any) {
      toast({ title: "Errore generazione", description: err.message, variant: "destructive" });
    } finally {
      setGenerating(false);
      setExtracting(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-1">
        <Image className="w-4 h-4 text-primary" />
        <span className="text-xs text-muted-foreground font-medium">Logo del brand</span>
      </div>
      <Label className="font-heading font-semibold text-lg">Carica o genera il tuo logo</Label>
      <p className="text-sm text-muted-foreground mt-1 mb-6">
        Il logo verrà analizzato dall'AI per estrarre automaticamente la palette colori del brand.
      </p>

      {logoUrl ? (
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-40 h-40 rounded-2xl border bg-white flex items-center justify-center p-4">
            <img src={logoUrl} alt="Logo" className="max-w-full max-h-full object-contain" />
            <button
              onClick={() => onLogoChange(null)}
              className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          {extracting && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Estrazione colori in corso...
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Upload */}
          <div
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-border rounded-xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-primary/30 hover:bg-primary/[0.02] transition-colors"
          >
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
            {uploading ? (
              <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" />
            ) : (
              <Upload className="w-8 h-8 text-muted-foreground" />
            )}
            <div className="text-center">
              <p className="text-sm font-medium">Carica logo</p>
              <p className="text-xs text-muted-foreground">PNG, JPG, SVG</p>
            </div>
          </div>

          {/* Generate */}
          <div className="border border-border rounded-xl p-6 flex flex-col gap-3">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-primary" />
              <p className="text-sm font-medium">Genera con AI</p>
            </div>
            <Input
              placeholder="Stile (es: minimale, bold, tech...)"
              value={logoStyle}
              onChange={(e) => setLogoStyle(e.target.value)}
              className="text-sm"
            />
            <Button onClick={handleGenerate} disabled={generating || !brandName} size="sm" className="w-full">
              {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
              {generating ? "Generazione..." : "Genera logo"}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
