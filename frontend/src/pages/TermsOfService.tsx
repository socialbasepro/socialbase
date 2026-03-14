import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-8">
          <ArrowLeft className="w-4 h-4" /> Torna al sito
        </Link>

        <h1 className="text-3xl font-heading font-bold mb-2">Termini e Condizioni</h1>
        <p className="text-sm text-muted-foreground mb-8">Ultimo aggiornamento: 6 marzo 2026</p>

        <div className="prose prose-sm dark:prose-invert max-w-none space-y-6 text-foreground">
          <section>
            <h2 className="text-xl font-heading font-semibold">1. Accettazione dei Termini</h2>
            <p>Utilizzando Socialbase ("la Piattaforma"), accetti integralmente i presenti Termini e Condizioni. Se non accetti questi termini, non utilizzare il servizio.</p>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">2. Descrizione del Servizio</h2>
            <p>Socialbase è una piattaforma SaaS per la gestione professionale dei social media che offre:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Creazione e gestione di piani editoriali.</li>
              <li>Analisi delle performance dei profili social.</li>
              <li>Generazione di contenuti e strategie tramite intelligenza artificiale.</li>
              <li>Gestione multi-brand e collaborazione team.</li>
              <li>Programmazione e pubblicazione di contenuti.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">3. Registrazione e Account</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Devi avere almeno 16 anni per utilizzare il servizio.</li>
              <li>Le informazioni fornite in fase di registrazione devono essere veritiere e complete.</li>
              <li>Sei responsabile della sicurezza del tuo account e della tua password.</li>
              <li>Un account non può essere condiviso tra più persone fisiche.</li>
              <li>Ci riserviamo il diritto di sospendere o eliminare account che violino questi termini.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">4. Piani e Pagamenti</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>La piattaforma offre piani gratuiti e a pagamento con diverse funzionalità.</li>
              <li>I pagamenti per piani a pagamento sono gestiti tramite processori di pagamento sicuri (Stripe).</li>
              <li>Gli abbonamenti si rinnovano automaticamente salvo disdetta.</li>
              <li>I crediti AI non utilizzati non sono rimborsabili e non si accumulano tra i periodi di fatturazione.</li>
              <li>Ci riserviamo il diritto di modificare i prezzi con preavviso di 30 giorni.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">5. Uso Consentito</h2>
            <p>Ti impegni a:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Utilizzare la piattaforma in conformità con le leggi applicabili.</li>
              <li>Non utilizzare il servizio per attività illegali, fraudolente o dannose.</li>
              <li>Non tentare di accedere ad account o dati di altri utenti.</li>
              <li>Non interferire con il funzionamento della piattaforma.</li>
              <li>Non utilizzare sistemi automatizzati per accedere al servizio senza autorizzazione.</li>
              <li>Rispettare i termini di servizio delle piattaforme social collegate (Instagram, TikTok, YouTube).</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">6. Proprietà Intellettuale</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>La piattaforma, il suo design, codice e contenuti sono di proprietà di Socialbase.</li>
              <li>I contenuti generati dall'utente restano di proprietà dell'utente.</li>
              <li>I contenuti generati dall'AI sono forniti come suggerimenti e l'utente ne assume la responsabilità per l'uso.</li>
              <li>Concedi a Socialbase una licenza limitata per elaborare i tuoi contenuti al fine di erogare il servizio.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">7. Limitazione di Responsabilità</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Il servizio è fornito "così com'è" senza garanzie di alcun tipo.</li>
              <li>Non garantiamo risultati specifici dall'utilizzo della piattaforma.</li>
              <li>Non siamo responsabili per perdite di dati causate da eventi al di fuori del nostro controllo.</li>
              <li>La nostra responsabilità massima è limitata all'importo pagato per il servizio negli ultimi 12 mesi.</li>
              <li>Non siamo responsabili per modifiche alle API delle piattaforme social che possano influire sul servizio.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">8. Cancellazione e Recesso</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Puoi cancellare il tuo account in qualsiasi momento dalla pagina Profilo.</li>
              <li>La cancellazione comporta l'eliminazione permanente di tutti i dati associati.</li>
              <li>Per gli abbonamenti a pagamento, la cancellazione avrà effetto alla fine del periodo di fatturazione corrente.</li>
              <li>Hai diritto di recesso entro 14 giorni dall'acquisto, ai sensi della normativa europea sui consumatori.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">9. Modifiche ai Termini</h2>
            <p>Ci riserviamo il diritto di modificare questi Termini e Condizioni. Le modifiche significative saranno comunicate con un preavviso di almeno 15 giorni tramite email o notifica nella piattaforma. L'uso continuato del servizio dopo la modifica costituisce accettazione dei nuovi termini.</p>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">10. Legge Applicabile e Foro Competente</h2>
            <p>I presenti Termini sono regolati dalla legge italiana. Per qualsiasi controversia sarà competente il Foro del luogo di residenza del consumatore, ai sensi del Codice del Consumo (D.Lgs. 206/2005).</p>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">11. Contatti</h2>
            <p>Per qualsiasi domanda relativa ai presenti Termini, contattaci a: <strong>support@socialbase.app</strong></p>
          </section>
        </div>
      </div>
    </div>
  );
}
