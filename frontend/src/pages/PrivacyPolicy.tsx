import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-8">
          <ArrowLeft className="w-4 h-4" /> Torna al sito
        </Link>

        <h1 className="text-3xl font-heading font-bold mb-2">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground mb-8">Ultimo aggiornamento: 6 marzo 2026</p>

        <div className="prose prose-sm dark:prose-invert max-w-none space-y-6 text-foreground">
          <section>
            <h2 className="text-xl font-heading font-semibold">1. Titolare del Trattamento</h2>
            <p>Il titolare del trattamento dei dati personali è Socialbase ("noi", "nostro", "la Piattaforma"). Per qualsiasi richiesta relativa alla privacy, contattaci all'indirizzo: <strong>privacy@socialbase.app</strong></p>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">2. Dati Raccolti</h2>
            <p>Raccogliamo i seguenti dati personali:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>Dati di registrazione:</strong> nome completo, indirizzo email, password (criptata).</li>
              <li><strong>Dati del profilo:</strong> immagine del profilo, lingua preferita, piano di abbonamento.</li>
              <li><strong>Dati di utilizzo:</strong> log di accesso, interazioni con la piattaforma, crediti utilizzati.</li>
              <li><strong>Dati social:</strong> token di accesso OAuth per i profili social collegati (Instagram, TikTok), dati analitici pubblici dei profili collegati.</li>
              <li><strong>Dati tecnici:</strong> indirizzo IP, tipo di browser, sistema operativo, dati di navigazione.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">3. Finalità del Trattamento</h2>
            <p>I dati vengono trattati per le seguenti finalità:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Creazione e gestione dell'account utente.</li>
              <li>Erogazione dei servizi della piattaforma (gestione social, analisi, pianificazione).</li>
              <li>Comunicazioni relative al servizio e aggiornamenti.</li>
              <li>Miglioramento della piattaforma e analisi statistiche aggregate.</li>
              <li>Adempimento di obblighi legali e normativi.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">4. Base Giuridica</h2>
            <p>Il trattamento dei dati si basa su:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>Consenso:</strong> per la registrazione e l'utilizzo dei servizi.</li>
              <li><strong>Esecuzione contrattuale:</strong> per l'erogazione dei servizi richiesti.</li>
              <li><strong>Legittimo interesse:</strong> per il miglioramento della piattaforma e la sicurezza.</li>
              <li><strong>Obbligo legale:</strong> per adempimenti fiscali e normativi.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">5. Conservazione dei Dati</h2>
            <p>I dati personali vengono conservati per il tempo necessario all'erogazione del servizio e comunque non oltre 24 mesi dalla cessazione dell'account, salvo obblighi di legge che ne richiedano una conservazione più lunga.</p>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">6. Condivisione dei Dati</h2>
            <p>I dati non vengono venduti a terzi. Possono essere condivisi con:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Fornitori di servizi tecnici (hosting, database, elaborazione pagamenti).</li>
              <li>Piattaforme social (Meta, TikTok) tramite API ufficiali per le funzionalità richieste.</li>
              <li>Autorità competenti, se richiesto dalla legge.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">7. Diritti dell'Interessato</h2>
            <p>Ai sensi del GDPR (Regolamento UE 2016/679), hai diritto a:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Accedere ai tuoi dati personali.</li>
              <li>Rettificare dati inesatti o incompleti.</li>
              <li>Richiedere la cancellazione dei dati ("diritto all'oblio").</li>
              <li>Limitare o opporti al trattamento.</li>
              <li>Richiedere la portabilità dei dati.</li>
              <li>Revocare il consenso in qualsiasi momento.</li>
              <li>Presentare reclamo all'Autorità Garante per la Protezione dei Dati Personali.</li>
            </ul>
            <p>Per esercitare i tuoi diritti, scrivi a: <strong>privacy@socialbase.app</strong></p>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">8. Cookie</h2>
            <p>La piattaforma utilizza cookie tecnici necessari al funzionamento del servizio. Non vengono utilizzati cookie di profilazione di terze parti senza il tuo consenso esplicito.</p>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">9. Sicurezza</h2>
            <p>Adottiamo misure tecniche e organizzative adeguate per proteggere i tuoi dati, inclusi crittografia dei dati in transito e a riposo, autenticazione sicura e controlli di accesso.</p>
          </section>

          <section>
            <h2 className="text-xl font-heading font-semibold">10. Modifiche</h2>
            <p>Ci riserviamo il diritto di aggiornare questa Privacy Policy. Le modifiche saranno comunicate tramite la piattaforma o via email.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
