// ============================================================
// DER DRITTE – Email content per language & email type
// ============================================================
// Subjects from emails/README.md, body text from email templates.
// ============================================================

export type SupportedLanguage = 'de' | 'en' | 'es' | 'fr' | 'it' | 'ru' | 'pt' | 'tr';
export type EmailActionType = 'signup' | 'recovery' | 'magiclink' | 'email_change' | 'invite';

/** Map Supabase email_action_type to our template name */
export const ACTION_TO_TEMPLATE: Record<EmailActionType, string> = {
  signup: 'confirm-signup',
  recovery: 'reset-password',
  magiclink: 'magic-link',
  email_change: 'change-email',
  invite: 'invite',
};

export const DEFAULT_LANGUAGE: SupportedLanguage = 'de';

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = ['de', 'en', 'es', 'fr', 'it', 'ru', 'pt', 'tr'];

interface EmailContent {
  subject: string;
  heading: string;
  preheader: string;
  bodyLines: string[];
  ctaLabel: string;
  fallbackText: string;
  footerIgnore: string;
  footerTagline: string;
  footerLegal: string;
  footerPrivacy: string;
  footerTerms: string;
}

// ---- Content per language × email type ----

const CONTENT: Record<SupportedLanguage, Record<EmailActionType, EmailContent>> = {
  de: {
    signup: {
      subject: 'Willkommen bei Der Dritte',
      heading: 'Sch\u00f6n, dass du da bist.',
      preheader: 'Best\u00e4tige deine E-Mail und starte deine erste Mediation.',
      bodyLines: [
        'Du hast den ersten Schritt gemacht \u2013 und das ist oft der schwerste.',
        'Der Dritte ist dein neutraler Begleiter, wenn Gespr\u00e4che schwierig werden. Kein Richter, kein Therapeut \u2013 ein geduldiger Freund, der beiden Seiten zuh\u00f6rt.',
        'Best\u00e4tige jetzt deine E-Mail-Adresse, um loszulegen:',
      ],
      ctaLabel: 'E-Mail best\u00e4tigen',
      fallbackText: 'Falls der Button nicht funktioniert, kopiere diesen Link in deinen Browser:',
      footerIgnore: 'Falls du dich nicht bei Der Dritte registriert hast, kannst du diese E-Mail ignorieren.',
      footerTagline: 'Der Dritte &middot; Ein gemeinsamer Freund zur Verst\u00e4ndigung.',
      footerLegal: 'Impressum',
      footerPrivacy: 'Datenschutz',
      footerTerms: 'AGB',
    },
    recovery: {
      subject: 'Passwort zur\u00fccksetzen',
      heading: 'Passwort zur\u00fccksetzen',
      preheader: 'Setze dein Passwort f\u00fcr Der Dritte zur\u00fcck.',
      bodyLines: [
        'Du hast eine Anfrage zum Zur\u00fccksetzen deines Passworts gestellt.',
        'Klicke auf den Button, um ein neues Passwort zu w\u00e4hlen:',
      ],
      ctaLabel: 'Passwort zur\u00fccksetzen',
      fallbackText: 'Falls der Button nicht funktioniert, kopiere diesen Link in deinen Browser:',
      footerIgnore: 'Falls du kein neues Passwort angefordert hast, kannst du diese E-Mail ignorieren.',
      footerTagline: 'Der Dritte &middot; Ein gemeinsamer Freund zur Verst\u00e4ndigung.',
      footerLegal: 'Impressum',
      footerPrivacy: 'Datenschutz',
      footerTerms: 'AGB',
    },
    magiclink: {
      subject: 'Dein Anmelde-Link',
      heading: 'Dein Anmelde-Link',
      preheader: 'Melde dich mit einem Klick bei Der Dritte an.',
      bodyLines: ['Klicke auf den Button, um dich bei Der Dritte anzumelden:'],
      ctaLabel: 'Anmelden',
      fallbackText: 'Falls der Button nicht funktioniert, kopiere diesen Link in deinen Browser:',
      footerIgnore: 'Falls du diesen Link nicht angefordert hast, kannst du diese E-Mail ignorieren.',
      footerTagline: 'Der Dritte &middot; Ein gemeinsamer Freund zur Verst\u00e4ndigung.',
      footerLegal: 'Impressum',
      footerPrivacy: 'Datenschutz',
      footerTerms: 'AGB',
    },
    email_change: {
      subject: 'Neue E-Mail-Adresse best\u00e4tigen',
      heading: 'Neue E-Mail-Adresse best\u00e4tigen',
      preheader: 'Best\u00e4tige deine neue E-Mail-Adresse f\u00fcr Der Dritte.',
      bodyLines: [
        'Du hast deine E-Mail-Adresse ge\u00e4ndert.',
        'Best\u00e4tige deine neue E-Mail-Adresse, indem du auf den Button klickst:',
      ],
      ctaLabel: 'E-Mail best\u00e4tigen',
      fallbackText: 'Falls der Button nicht funktioniert, kopiere diesen Link in deinen Browser:',
      footerIgnore: 'Falls du deine E-Mail-Adresse nicht ge\u00e4ndert hast, kontaktiere uns bitte.',
      footerTagline: 'Der Dritte &middot; Ein gemeinsamer Freund zur Verst\u00e4ndigung.',
      footerLegal: 'Impressum',
      footerPrivacy: 'Datenschutz',
      footerTerms: 'AGB',
    },
    invite: {
      subject: 'Du wurdest zu Der Dritte eingeladen',
      heading: 'Du wurdest eingeladen.',
      preheader: 'Jemand m\u00f6chte mit dir \u00fcber Der Dritte sprechen.',
      bodyLines: [
        'Du wurdest eingeladen, Der Dritte zu nutzen \u2013 ein neutraler Begleiter f\u00fcr schwierige Gespr\u00e4che.',
        'Klicke auf den Button, um die Einladung anzunehmen:',
      ],
      ctaLabel: 'Einladung annehmen',
      fallbackText: 'Falls der Button nicht funktioniert, kopiere diesen Link in deinen Browser:',
      footerIgnore: 'Falls du diese Einladung nicht erwartet hast, kannst du diese E-Mail ignorieren.',
      footerTagline: 'Der Dritte &middot; Ein gemeinsamer Freund zur Verst\u00e4ndigung.',
      footerLegal: 'Impressum',
      footerPrivacy: 'Datenschutz',
      footerTerms: 'AGB',
    },
  },
  en: {
    signup: {
      subject: 'Welcome to Der Dritte',
      heading: 'Glad you\u2019re here.',
      preheader: 'Confirm your email and start your first mediation.',
      bodyLines: [
        'You\u2019ve taken the first step \u2013 and that\u2019s often the hardest.',
        'Der Dritte is your neutral companion when conversations get difficult. Not a judge, not a therapist \u2013 a patient friend who listens to both sides.',
        'Confirm your email address to get started:',
      ],
      ctaLabel: 'Confirm email',
      fallbackText: 'If the button doesn\u2019t work, copy this link into your browser:',
      footerIgnore: 'If you didn\u2019t sign up for Der Dritte, you can safely ignore this email.',
      footerTagline: 'Der Dritte &middot; A shared friend for understanding.',
      footerLegal: 'Legal Notice',
      footerPrivacy: 'Privacy',
      footerTerms: 'Terms',
    },
    recovery: {
      subject: 'Reset your password',
      heading: 'Reset your password',
      preheader: 'Reset your password for Der Dritte.',
      bodyLines: ['You requested a password reset.', 'Click the button below to choose a new password:'],
      ctaLabel: 'Reset password',
      fallbackText: 'If the button doesn\u2019t work, copy this link into your browser:',
      footerIgnore: 'If you didn\u2019t request a password reset, you can safely ignore this email.',
      footerTagline: 'Der Dritte &middot; A shared friend for understanding.',
      footerLegal: 'Legal Notice',
      footerPrivacy: 'Privacy',
      footerTerms: 'Terms',
    },
    magiclink: {
      subject: 'Your sign-in link',
      heading: 'Your sign-in link',
      preheader: 'Sign in to Der Dritte with one click.',
      bodyLines: ['Click the button to sign in to Der Dritte:'],
      ctaLabel: 'Sign in',
      fallbackText: 'If the button doesn\u2019t work, copy this link into your browser:',
      footerIgnore: 'If you didn\u2019t request this link, you can safely ignore this email.',
      footerTagline: 'Der Dritte &middot; A shared friend for understanding.',
      footerLegal: 'Legal Notice',
      footerPrivacy: 'Privacy',
      footerTerms: 'Terms',
    },
    email_change: {
      subject: 'Confirm your new email',
      heading: 'Confirm your new email',
      preheader: 'Confirm your new email address for Der Dritte.',
      bodyLines: ['You changed your email address.', 'Confirm your new email address by clicking the button:'],
      ctaLabel: 'Confirm email',
      fallbackText: 'If the button doesn\u2019t work, copy this link into your browser:',
      footerIgnore: 'If you didn\u2019t change your email, please contact us.',
      footerTagline: 'Der Dritte &middot; A shared friend for understanding.',
      footerLegal: 'Legal Notice',
      footerPrivacy: 'Privacy',
      footerTerms: 'Terms',
    },
    invite: {
      subject: 'You\u2019ve been invited to Der Dritte',
      heading: 'You\u2019ve been invited.',
      preheader: 'Someone wants to talk with you through Der Dritte.',
      bodyLines: [
        'You\u2019ve been invited to use Der Dritte \u2013 a neutral companion for difficult conversations.',
        'Click the button to accept the invitation:',
      ],
      ctaLabel: 'Accept invitation',
      fallbackText: 'If the button doesn\u2019t work, copy this link into your browser:',
      footerIgnore: 'If you didn\u2019t expect this invitation, you can safely ignore this email.',
      footerTagline: 'Der Dritte &middot; A shared friend for understanding.',
      footerLegal: 'Legal Notice',
      footerPrivacy: 'Privacy',
      footerTerms: 'Terms',
    },
  },
  es: {
    signup: {
      subject: 'Bienvenido a Der Dritte',
      heading: 'Qu\u00e9 bueno que est\u00e1s aqu\u00ed.',
      preheader: 'Confirma tu correo y comienza tu primera mediaci\u00f3n.',
      bodyLines: [
        'Has dado el primer paso \u2013 y a menudo es el m\u00e1s dif\u00edcil.',
        'Der Dritte es tu compa\u00f1ero neutral cuando las conversaciones se ponen dif\u00edciles. No es un juez, no es un terapeuta \u2013 un amigo paciente que escucha a ambas partes.',
        'Confirma tu correo electr\u00f3nico para empezar:',
      ],
      ctaLabel: 'Confirmar correo',
      fallbackText: 'Si el bot\u00f3n no funciona, copia este enlace en tu navegador:',
      footerIgnore: 'Si no te registraste en Der Dritte, puedes ignorar este correo.',
      footerTagline: 'Der Dritte &middot; Un amigo com\u00fan para el entendimiento.',
      footerLegal: 'Aviso legal',
      footerPrivacy: 'Privacidad',
      footerTerms: 'T\u00e9rminos',
    },
    recovery: {
      subject: 'Restablecer contrase\u00f1a',
      heading: 'Restablecer contrase\u00f1a',
      preheader: 'Restablece tu contrase\u00f1a de Der Dritte.',
      bodyLines: ['Has solicitado restablecer tu contrase\u00f1a.', 'Haz clic en el bot\u00f3n para elegir una nueva contrase\u00f1a:'],
      ctaLabel: 'Restablecer contrase\u00f1a',
      fallbackText: 'Si el bot\u00f3n no funciona, copia este enlace en tu navegador:',
      footerIgnore: 'Si no solicitaste un restablecimiento, puedes ignorar este correo.',
      footerTagline: 'Der Dritte &middot; Un amigo com\u00fan para el entendimiento.',
      footerLegal: 'Aviso legal',
      footerPrivacy: 'Privacidad',
      footerTerms: 'T\u00e9rminos',
    },
    magiclink: {
      subject: 'Tu enlace de acceso',
      heading: 'Tu enlace de acceso',
      preheader: 'Inicia sesi\u00f3n en Der Dritte con un clic.',
      bodyLines: ['Haz clic en el bot\u00f3n para iniciar sesi\u00f3n en Der Dritte:'],
      ctaLabel: 'Iniciar sesi\u00f3n',
      fallbackText: 'Si el bot\u00f3n no funciona, copia este enlace en tu navegador:',
      footerIgnore: 'Si no solicitaste este enlace, puedes ignorar este correo.',
      footerTagline: 'Der Dritte &middot; Un amigo com\u00fan para el entendimiento.',
      footerLegal: 'Aviso legal',
      footerPrivacy: 'Privacidad',
      footerTerms: 'T\u00e9rminos',
    },
    email_change: {
      subject: 'Confirma tu nuevo correo',
      heading: 'Confirma tu nuevo correo',
      preheader: 'Confirma tu nueva direcci\u00f3n de correo para Der Dritte.',
      bodyLines: [
        'Has cambiado tu direcci\u00f3n de correo electr\u00f3nico.',
        'Confirma tu nueva direcci\u00f3n haciendo clic en el bot\u00f3n:',
      ],
      ctaLabel: 'Confirmar correo',
      fallbackText: 'Si el bot\u00f3n no funciona, copia este enlace en tu navegador:',
      footerIgnore: 'Si no cambiaste tu correo, cont\u00e1ctanos.',
      footerTagline: 'Der Dritte &middot; Un amigo com\u00fan para el entendimiento.',
      footerLegal: 'Aviso legal',
      footerPrivacy: 'Privacidad',
      footerTerms: 'T\u00e9rminos',
    },
    invite: {
      subject: 'Te han invitado a Der Dritte',
      heading: 'Has sido invitado.',
      preheader: 'Alguien quiere hablar contigo a trav\u00e9s de Der Dritte.',
      bodyLines: [
        'Has sido invitado a usar Der Dritte \u2013 un compa\u00f1ero neutral para conversaciones dif\u00edciles.',
        'Haz clic en el bot\u00f3n para aceptar la invitaci\u00f3n:',
      ],
      ctaLabel: 'Aceptar invitaci\u00f3n',
      fallbackText: 'Si el bot\u00f3n no funciona, copia este enlace en tu navegador:',
      footerIgnore: 'Si no esperabas esta invitaci\u00f3n, puedes ignorar este correo.',
      footerTagline: 'Der Dritte &middot; Un amigo com\u00fan para el entendimiento.',
      footerLegal: 'Aviso legal',
      footerPrivacy: 'Privacidad',
      footerTerms: 'T\u00e9rminos',
    },
  },
  fr: {
    signup: {
      subject: 'Bienvenue sur Der Dritte',
      heading: 'Content que tu sois l\u00e0.',
      preheader: 'Confirme ton e-mail et commence ta premi\u00e8re m\u00e9diation.',
      bodyLines: [
        'Tu as fait le premier pas \u2013 et c\u2019est souvent le plus difficile.',
        'Der Dritte est ton compagnon neutre quand les conversations deviennent difficiles. Pas un juge, pas un th\u00e9rapeute \u2013 un ami patient qui \u00e9coute les deux c\u00f4t\u00e9s.',
        'Confirme ton adresse e-mail pour commencer\u00a0:',
      ],
      ctaLabel: 'Confirmer l\u2019e-mail',
      fallbackText: 'Si le bouton ne fonctionne pas, copie ce lien dans ton navigateur\u00a0:',
      footerIgnore: 'Si tu ne t\u2019es pas inscrit(e) sur Der Dritte, tu peux ignorer cet e-mail.',
      footerTagline: 'Der Dritte &middot; Un ami commun pour se comprendre.',
      footerLegal: 'Mentions l\u00e9gales',
      footerPrivacy: 'Confidentialit\u00e9',
      footerTerms: 'CGU',
    },
    recovery: {
      subject: 'R\u00e9initialiser le mot de passe',
      heading: 'R\u00e9initialiser le mot de passe',
      preheader: 'R\u00e9initialise ton mot de passe Der Dritte.',
      bodyLines: [
        'Tu as demand\u00e9 \u00e0 r\u00e9initialiser ton mot de passe.',
        'Clique sur le bouton pour choisir un nouveau mot de passe\u00a0:',
      ],
      ctaLabel: 'R\u00e9initialiser',
      fallbackText: 'Si le bouton ne fonctionne pas, copie ce lien dans ton navigateur\u00a0:',
      footerIgnore: 'Si tu n\u2019as pas demand\u00e9 de r\u00e9initialisation, tu peux ignorer cet e-mail.',
      footerTagline: 'Der Dritte &middot; Un ami commun pour se comprendre.',
      footerLegal: 'Mentions l\u00e9gales',
      footerPrivacy: 'Confidentialit\u00e9',
      footerTerms: 'CGU',
    },
    magiclink: {
      subject: 'Ton lien de connexion',
      heading: 'Ton lien de connexion',
      preheader: 'Connecte-toi \u00e0 Der Dritte en un clic.',
      bodyLines: ['Clique sur le bouton pour te connecter \u00e0 Der Dritte\u00a0:'],
      ctaLabel: 'Se connecter',
      fallbackText: 'Si le bouton ne fonctionne pas, copie ce lien dans ton navigateur\u00a0:',
      footerIgnore: 'Si tu n\u2019as pas demand\u00e9 ce lien, tu peux ignorer cet e-mail.',
      footerTagline: 'Der Dritte &middot; Un ami commun pour se comprendre.',
      footerLegal: 'Mentions l\u00e9gales',
      footerPrivacy: 'Confidentialit\u00e9',
      footerTerms: 'CGU',
    },
    email_change: {
      subject: 'Confirme ton nouvel e-mail',
      heading: 'Confirme ton nouvel e-mail',
      preheader: 'Confirme ta nouvelle adresse e-mail pour Der Dritte.',
      bodyLines: ['Tu as chang\u00e9 ton adresse e-mail.', 'Confirme ta nouvelle adresse en cliquant sur le bouton\u00a0:'],
      ctaLabel: 'Confirmer l\u2019e-mail',
      fallbackText: 'Si le bouton ne fonctionne pas, copie ce lien dans ton navigateur\u00a0:',
      footerIgnore: 'Si tu n\u2019as pas chang\u00e9 ton e-mail, contacte-nous.',
      footerTagline: 'Der Dritte &middot; Un ami commun pour se comprendre.',
      footerLegal: 'Mentions l\u00e9gales',
      footerPrivacy: 'Confidentialit\u00e9',
      footerTerms: 'CGU',
    },
    invite: {
      subject: 'Tu as \u00e9t\u00e9 invit\u00e9(e) sur Der Dritte',
      heading: 'Tu as \u00e9t\u00e9 invit\u00e9(e).',
      preheader: 'Quelqu\u2019un souhaite te parler via Der Dritte.',
      bodyLines: [
        'Tu as \u00e9t\u00e9 invit\u00e9(e) \u00e0 utiliser Der Dritte \u2013 un compagnon neutre pour les conversations difficiles.',
        'Clique sur le bouton pour accepter l\u2019invitation\u00a0:',
      ],
      ctaLabel: 'Accepter l\u2019invitation',
      fallbackText: 'Si le bouton ne fonctionne pas, copie ce lien dans ton navigateur\u00a0:',
      footerIgnore: 'Si tu n\u2019attendais pas cette invitation, tu peux ignorer cet e-mail.',
      footerTagline: 'Der Dritte &middot; Un ami commun pour se comprendre.',
      footerLegal: 'Mentions l\u00e9gales',
      footerPrivacy: 'Confidentialit\u00e9',
      footerTerms: 'CGU',
    },
  },
  it: {
    signup: {
      subject: 'Benvenuto su Der Dritte',
      heading: 'Che bello che sei qui.',
      preheader: 'Conferma la tua email e inizia la tua prima mediazione.',
      bodyLines: [
        'Hai fatto il primo passo \u2013 e spesso \u00e8 il pi\u00f9 difficile.',
        'Der Dritte \u00e8 il tuo compagno neutrale quando le conversazioni si fanno difficili. Non un giudice, non un terapeuta \u2013 un amico paziente che ascolta entrambe le parti.',
        'Conferma il tuo indirizzo email per iniziare:',
      ],
      ctaLabel: 'Conferma email',
      fallbackText: 'Se il pulsante non funziona, copia questo link nel tuo browser:',
      footerIgnore: 'Se non ti sei registrato su Der Dritte, puoi ignorare questa email.',
      footerTagline: 'Der Dritte &middot; Un amico comune per comprendersi.',
      footerLegal: 'Note legali',
      footerPrivacy: 'Privacy',
      footerTerms: 'Termini',
    },
    recovery: {
      subject: 'Reimposta la password',
      heading: 'Reimposta la password',
      preheader: 'Reimposta la tua password per Der Dritte.',
      bodyLines: ['Hai richiesto il reimpostamento della password.', 'Clicca il pulsante per scegliere una nuova password:'],
      ctaLabel: 'Reimposta password',
      fallbackText: 'Se il pulsante non funziona, copia questo link nel tuo browser:',
      footerIgnore: 'Se non hai richiesto il reimpostamento, puoi ignorare questa email.',
      footerTagline: 'Der Dritte &middot; Un amico comune per comprendersi.',
      footerLegal: 'Note legali',
      footerPrivacy: 'Privacy',
      footerTerms: 'Termini',
    },
    magiclink: {
      subject: 'Il tuo link di accesso',
      heading: 'Il tuo link di accesso',
      preheader: 'Accedi a Der Dritte con un clic.',
      bodyLines: ['Clicca il pulsante per accedere a Der Dritte:'],
      ctaLabel: 'Accedi',
      fallbackText: 'Se il pulsante non funziona, copia questo link nel tuo browser:',
      footerIgnore: 'Se non hai richiesto questo link, puoi ignorare questa email.',
      footerTagline: 'Der Dritte &middot; Un amico comune per comprendersi.',
      footerLegal: 'Note legali',
      footerPrivacy: 'Privacy',
      footerTerms: 'Termini',
    },
    email_change: {
      subject: 'Conferma la nuova email',
      heading: 'Conferma la nuova email',
      preheader: 'Conferma il tuo nuovo indirizzo email per Der Dritte.',
      bodyLines: ['Hai cambiato il tuo indirizzo email.', 'Conferma il nuovo indirizzo cliccando il pulsante:'],
      ctaLabel: 'Conferma email',
      fallbackText: 'Se il pulsante non funziona, copia questo link nel tuo browser:',
      footerIgnore: 'Se non hai cambiato la tua email, contattaci.',
      footerTagline: 'Der Dritte &middot; Un amico comune per comprendersi.',
      footerLegal: 'Note legali',
      footerPrivacy: 'Privacy',
      footerTerms: 'Termini',
    },
    invite: {
      subject: 'Sei stato invitato su Der Dritte',
      heading: 'Sei stato invitato.',
      preheader: 'Qualcuno vuole parlare con te tramite Der Dritte.',
      bodyLines: [
        'Sei stato invitato a usare Der Dritte \u2013 un compagno neutrale per le conversazioni difficili.',
        'Clicca il pulsante per accettare l\u2019invito:',
      ],
      ctaLabel: 'Accetta invito',
      fallbackText: 'Se il pulsante non funziona, copia questo link nel tuo browser:',
      footerIgnore: 'Se non ti aspettavi questo invito, puoi ignorare questa email.',
      footerTagline: 'Der Dritte &middot; Un amico comune per comprendersi.',
      footerLegal: 'Note legali',
      footerPrivacy: 'Privacy',
      footerTerms: 'Termini',
    },
  },
  pt: {
    signup: {
      subject: 'Bem-vindo ao Der Dritte',
      heading: 'Ainda bem que estas aqui.',
      preheader: 'Confirma o teu email e comeca a tua primeira mediacao.',
      bodyLines: [
        'Deste o primeiro passo - e muitas vezes esse e o mais dificil.',
        'Der Dritte e o teu companheiro neutro quando as conversas ficam dificeis. Nao e juiz nem terapeuta - e um amigo paciente que escuta os dois lados.',
        'Confirma o teu endereco de email para comecar:',
      ],
      ctaLabel: 'Confirmar email',
      fallbackText: 'Se o botao nao funcionar, copia esta ligacao para o teu navegador:',
      footerIgnore: 'Se nao te registaste no Der Dritte, podes ignorar este email.',
      footerTagline: 'Der Dritte &middot; Um amigo comum para melhor entendimento.',
      footerLegal: 'Aviso legal',
      footerPrivacy: 'Privacidade',
      footerTerms: 'Termos',
    },
    recovery: {
      subject: 'Redefinir palavra-passe',
      heading: 'Redefinir palavra-passe',
      preheader: 'Redefine a tua palavra-passe para Der Dritte.',
      bodyLines: ['Pediste para redefinir a tua palavra-passe.', 'Clica no botao para escolheres uma nova palavra-passe:'],
      ctaLabel: 'Redefinir palavra-passe',
      fallbackText: 'Se o botao nao funcionar, copia esta ligacao para o teu navegador:',
      footerIgnore: 'Se nao pediste esta redefinicao, podes ignorar este email.',
      footerTagline: 'Der Dritte &middot; Um amigo comum para melhor entendimento.',
      footerLegal: 'Aviso legal',
      footerPrivacy: 'Privacidade',
      footerTerms: 'Termos',
    },
    magiclink: {
      subject: 'A tua ligacao de acesso',
      heading: 'A tua ligacao de acesso',
      preheader: 'Entra no Der Dritte com um clique.',
      bodyLines: ['Clica no botao para entrares no Der Dritte:'],
      ctaLabel: 'Entrar',
      fallbackText: 'Se o botao nao funcionar, copia esta ligacao para o teu navegador:',
      footerIgnore: 'Se nao pediste esta ligacao, podes ignorar este email.',
      footerTagline: 'Der Dritte &middot; Um amigo comum para melhor entendimento.',
      footerLegal: 'Aviso legal',
      footerPrivacy: 'Privacidade',
      footerTerms: 'Termos',
    },
    email_change: {
      subject: 'Confirma o teu novo email',
      heading: 'Confirma o teu novo email',
      preheader: 'Confirma o teu novo endereco de email para Der Dritte.',
      bodyLines: ['Alteraste o teu endereco de email.', 'Confirma o novo endereco clicando no botao:'],
      ctaLabel: 'Confirmar email',
      fallbackText: 'Se o botao nao funcionar, copia esta ligacao para o teu navegador:',
      footerIgnore: 'Se nao alteraste o teu email, entra em contacto connosco.',
      footerTagline: 'Der Dritte &middot; Um amigo comum para melhor entendimento.',
      footerLegal: 'Aviso legal',
      footerPrivacy: 'Privacidade',
      footerTerms: 'Termos',
    },
    invite: {
      subject: 'Foste convidado para Der Dritte',
      heading: 'Foste convidado.',
      preheader: 'Alguem quer falar contigo atraves do Der Dritte.',
      bodyLines: [
        'Foste convidado a usar o Der Dritte - um companheiro neutro para conversas dificeis.',
        'Clica no botao para aceitares o convite:',
      ],
      ctaLabel: 'Aceitar convite',
      fallbackText: 'Se o botao nao funcionar, copia esta ligacao para o teu navegador:',
      footerIgnore: 'Se nao estavas a espera deste convite, podes ignorar este email.',
      footerTagline: 'Der Dritte &middot; Um amigo comum para melhor entendimento.',
      footerLegal: 'Aviso legal',
      footerPrivacy: 'Privacidade',
      footerTerms: 'Termos',
    },
  },
  tr: {
    signup: {
      subject: "Der Dritte'a hos geldin",
      heading: 'Burada olmana sevindik.',
      preheader: 'E-postani dogrula ve ilk arabuluculugunu baslat.',
      bodyLines: [
        'Ilk adimi attin - ve bu cogu zaman en zor olandir.',
        'Der Dritte, konusmalar zorlastiginda yanindaki tarafsiz eslikcidir. Ne hakimdir ne terapist - iki tarafi da dinleyen sabirli bir dosttur.',
        'Baslamak icin e-posta adresini dogrula:',
      ],
      ctaLabel: 'E-postayi dogrula',
      fallbackText: 'Buton calismazsa bu baglantiyi tarayicina kopyala:',
      footerIgnore: "Der Dritte'a kayit olmadiysan bu e-postayi gormezden gelebilirsin.",
      footerTagline: 'Der Dritte &middot; Anlayis icin ortak bir dost.',
      footerLegal: 'Yasal bildirim',
      footerPrivacy: 'Gizlilik',
      footerTerms: 'Kosullar',
    },
    recovery: {
      subject: 'Sifreni sifirla',
      heading: 'Sifreni sifirla',
      preheader: 'Der Dritte sifreni sifirla.',
      bodyLines: ['Sifre sifirlama talebinde bulundun.', 'Yeni bir sifre secmek icin asagidaki butona tikla:'],
      ctaLabel: 'Sifreyi sifirla',
      fallbackText: 'Buton calismazsa bu baglantiyi tarayicina kopyala:',
      footerIgnore: 'Bu sifre sifirlama talebini sen yapmadiysan bu e-postayi gormezden gelebilirsin.',
      footerTagline: 'Der Dritte &middot; Anlayis icin ortak bir dost.',
      footerLegal: 'Yasal bildirim',
      footerPrivacy: 'Gizlilik',
      footerTerms: 'Kosullar',
    },
    magiclink: {
      subject: 'Giris baglantin',
      heading: 'Giris baglantin',
      preheader: "Der Dritte'a tek tikla giris yap.",
      bodyLines: ["Der Dritte'a giris yapmak icin butona tikla:"],
      ctaLabel: 'Giris yap',
      fallbackText: 'Buton calismazsa bu baglantiyi tarayicina kopyala:',
      footerIgnore: 'Bu baglantiyi sen istemediysen bu e-postayi gormezden gelebilirsin.',
      footerTagline: 'Der Dritte &middot; Anlayis icin ortak bir dost.',
      footerLegal: 'Yasal bildirim',
      footerPrivacy: 'Gizlilik',
      footerTerms: 'Kosullar',
    },
    email_change: {
      subject: 'Yeni e-postani dogrula',
      heading: 'Yeni e-postani dogrula',
      preheader: "Der Dritte icin yeni e-posta adresini dogrula.",
      bodyLines: ['E-posta adresini degistirdin.', 'Yeni e-posta adresini butona tiklayarak dogrula:'],
      ctaLabel: 'E-postayi dogrula',
      fallbackText: 'Buton calismazsa bu baglantiyi tarayicina kopyala:',
      footerIgnore: 'E-postani sen degistirmediysen lutfen bizimle iletisime gec.',
      footerTagline: 'Der Dritte &middot; Anlayis icin ortak bir dost.',
      footerLegal: 'Yasal bildirim',
      footerPrivacy: 'Gizlilik',
      footerTerms: 'Kosullar',
    },
    invite: {
      subject: "Der Dritte'a davet edildin",
      heading: 'Davet edildin.',
      preheader: 'Birisi seninle Der Dritte uzerinden konusmak istiyor.',
      bodyLines: [
        'Der Dritte kullanman icin davet edildin - zor konusmalar icin tarafsiz bir eslikci.',
        'Daveti kabul etmek icin butona tikla:',
      ],
      ctaLabel: 'Daveti kabul et',
      fallbackText: 'Buton calismazsa bu baglantiyi tarayicina kopyala:',
      footerIgnore: 'Bu daveti beklemiyorduysan bu e-postayi gormezden gelebilirsin.',
      footerTagline: 'Der Dritte &middot; Anlayis icin ortak bir dost.',
      footerLegal: 'Yasal bildirim',
      footerPrivacy: 'Gizlilik',
      footerTerms: 'Kosullar',
    },
  },
  ru: {
    signup: {
      subject: '\u0414\u043e\u0431\u0440\u043e \u043f\u043e\u0436\u0430\u043b\u043e\u0432\u0430\u0442\u044c \u0432 Der Dritte',
      heading: '\u0420\u0430\u0434\u044b, \u0447\u0442\u043e \u0442\u044b \u0437\u0434\u0435\u0441\u044c.',
      preheader:
        '\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438 \u044d\u043b\u0435\u043a\u0442\u0440\u043e\u043d\u043d\u0443\u044e \u043f\u043e\u0447\u0442\u0443 \u0438 \u043d\u0430\u0447\u043d\u0438 \u043f\u0435\u0440\u0432\u0443\u044e \u043c\u0435\u0434\u0438\u0430\u0446\u0438\u044e.',
      bodyLines: [
        '\u0422\u044b \u0441\u0434\u0435\u043b\u0430\u043b(\u0430) \u043f\u0435\u0440\u0432\u044b\u0439 \u0448\u0430\u0433 \u2013 \u0438 \u044d\u0442\u043e \u0447\u0430\u0441\u0442\u043e \u0441\u0430\u043c\u043e\u0435 \u0441\u043b\u043e\u0436\u043d\u043e\u0435.',
        'Der Dritte \u2013 \u0442\u0432\u043e\u0439 \u043d\u0435\u0439\u0442\u0440\u0430\u043b\u044c\u043d\u044b\u0439 \u0441\u043f\u0443\u0442\u043d\u0438\u043a, \u043a\u043e\u0433\u0434\u0430 \u0440\u0430\u0437\u0433\u043e\u0432\u043e\u0440\u044b \u0441\u0442\u0430\u043d\u043e\u0432\u044f\u0442\u0441\u044f \u0441\u043b\u043e\u0436\u043d\u044b\u043c\u0438. \u041d\u0435 \u0441\u0443\u0434\u044c\u044f, \u043d\u0435 \u0442\u0435\u0440\u0430\u043f\u0435\u0432\u0442 \u2013 \u0442\u0435\u0440\u043f\u0435\u043b\u0438\u0432\u044b\u0439 \u0434\u0440\u0443\u0433, \u043a\u043e\u0442\u043e\u0440\u044b\u0439 \u0441\u043b\u0443\u0448\u0430\u0435\u0442 \u043e\u0431\u0435 \u0441\u0442\u043e\u0440\u043e\u043d\u044b.',
        '\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438 \u0441\u0432\u043e\u0439 \u0430\u0434\u0440\u0435\u0441 \u044d\u043b\u0435\u043a\u0442\u0440\u043e\u043d\u043d\u043e\u0439 \u043f\u043e\u0447\u0442\u044b, \u0447\u0442\u043e\u0431\u044b \u043d\u0430\u0447\u0430\u0442\u044c:',
      ],
      ctaLabel: '\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044c',
      fallbackText:
        '\u0415\u0441\u043b\u0438 \u043a\u043d\u043e\u043f\u043a\u0430 \u043d\u0435 \u0440\u0430\u0431\u043e\u0442\u0430\u0435\u0442, \u0441\u043a\u043e\u043f\u0438\u0440\u0443\u0439 \u044d\u0442\u0443 \u0441\u0441\u044b\u043b\u043a\u0443 \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440:',
      footerIgnore:
        '\u0415\u0441\u043b\u0438 \u0442\u044b \u043d\u0435 \u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0438\u0440\u043e\u0432\u0430\u043b\u0441\u044f(\u0430\u0441\u044c) \u0432 Der Dritte, \u043f\u0440\u043e\u0441\u0442\u043e \u0438\u0433\u043d\u043e\u0440\u0438\u0440\u0443\u0439 \u044d\u0442\u043e \u043f\u0438\u0441\u044c\u043c\u043e.',
      footerTagline:
        'Der Dritte &middot; \u041e\u0431\u0449\u0438\u0439 \u0434\u0440\u0443\u0433 \u0434\u043b\u044f \u0432\u0437\u0430\u0438\u043c\u043e\u043f\u043e\u043d\u0438\u043c\u0430\u043d\u0438\u044f.',
      footerLegal: '\u041f\u0440\u0430\u0432\u043e\u0432\u0430\u044f \u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u044f',
      footerPrivacy: '\u041a\u043e\u043d\u0444\u0438\u0434\u0435\u043d\u0446\u0438\u0430\u043b\u044c\u043d\u043e\u0441\u0442\u044c',
      footerTerms: '\u0423\u0441\u043b\u043e\u0432\u0438\u044f',
    },
    recovery: {
      subject: '\u0421\u0431\u0440\u043e\u0441 \u043f\u0430\u0440\u043e\u043b\u044f',
      heading: '\u0421\u0431\u0440\u043e\u0441 \u043f\u0430\u0440\u043e\u043b\u044f',
      preheader: '\u0421\u0431\u0440\u043e\u0441\u044c \u043f\u0430\u0440\u043e\u043b\u044c \u0434\u043b\u044f Der Dritte.',
      bodyLines: [
        '\u0422\u044b \u0437\u0430\u043f\u0440\u043e\u0441\u0438\u043b(\u0430) \u0441\u0431\u0440\u043e\u0441 \u043f\u0430\u0440\u043e\u043b\u044f.',
        '\u041d\u0430\u0436\u043c\u0438 \u043a\u043d\u043e\u043f\u043a\u0443, \u0447\u0442\u043e\u0431\u044b \u0432\u044b\u0431\u0440\u0430\u0442\u044c \u043d\u043e\u0432\u044b\u0439 \u043f\u0430\u0440\u043e\u043b\u044c:',
      ],
      ctaLabel: '\u0421\u0431\u0440\u043e\u0441\u0438\u0442\u044c \u043f\u0430\u0440\u043e\u043b\u044c',
      fallbackText:
        '\u0415\u0441\u043b\u0438 \u043a\u043d\u043e\u043f\u043a\u0430 \u043d\u0435 \u0440\u0430\u0431\u043e\u0442\u0430\u0435\u0442, \u0441\u043a\u043e\u043f\u0438\u0440\u0443\u0439 \u044d\u0442\u0443 \u0441\u0441\u044b\u043b\u043a\u0443 \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440:',
      footerIgnore:
        '\u0415\u0441\u043b\u0438 \u0442\u044b \u043d\u0435 \u0437\u0430\u043f\u0440\u0430\u0448\u0438\u0432\u0430\u043b(\u0430) \u0441\u0431\u0440\u043e\u0441, \u043f\u0440\u043e\u0441\u0442\u043e \u0438\u0433\u043d\u043e\u0440\u0438\u0440\u0443\u0439 \u044d\u0442\u043e \u043f\u0438\u0441\u044c\u043c\u043e.',
      footerTagline:
        'Der Dritte &middot; \u041e\u0431\u0449\u0438\u0439 \u0434\u0440\u0443\u0433 \u0434\u043b\u044f \u0432\u0437\u0430\u0438\u043c\u043e\u043f\u043e\u043d\u0438\u043c\u0430\u043d\u0438\u044f.',
      footerLegal: '\u041f\u0440\u0430\u0432\u043e\u0432\u0430\u044f \u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u044f',
      footerPrivacy: '\u041a\u043e\u043d\u0444\u0438\u0434\u0435\u043d\u0446\u0438\u0430\u043b\u044c\u043d\u043e\u0441\u0442\u044c',
      footerTerms: '\u0423\u0441\u043b\u043e\u0432\u0438\u044f',
    },
    magiclink: {
      subject: '\u0422\u0432\u043e\u044f \u0441\u0441\u044b\u043b\u043a\u0430 \u0434\u043b\u044f \u0432\u0445\u043e\u0434\u0430',
      heading: '\u0422\u0432\u043e\u044f \u0441\u0441\u044b\u043b\u043a\u0430 \u0434\u043b\u044f \u0432\u0445\u043e\u0434\u0430',
      preheader: '\u0412\u043e\u0439\u0434\u0438 \u0432 Der Dritte \u043e\u0434\u043d\u0438\u043c \u043a\u043b\u0438\u043a\u043e\u043c.',
      bodyLines: [
        '\u041d\u0430\u0436\u043c\u0438 \u043a\u043d\u043e\u043f\u043a\u0443, \u0447\u0442\u043e\u0431\u044b \u0432\u043e\u0439\u0442\u0438 \u0432 Der Dritte:',
      ],
      ctaLabel: '\u0412\u043e\u0439\u0442\u0438',
      fallbackText:
        '\u0415\u0441\u043b\u0438 \u043a\u043d\u043e\u043f\u043a\u0430 \u043d\u0435 \u0440\u0430\u0431\u043e\u0442\u0430\u0435\u0442, \u0441\u043a\u043e\u043f\u0438\u0440\u0443\u0439 \u044d\u0442\u0443 \u0441\u0441\u044b\u043b\u043a\u0443 \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440:',
      footerIgnore:
        '\u0415\u0441\u043b\u0438 \u0442\u044b \u043d\u0435 \u0437\u0430\u043f\u0440\u0430\u0448\u0438\u0432\u0430\u043b(\u0430) \u044d\u0442\u0443 \u0441\u0441\u044b\u043b\u043a\u0443, \u043f\u0440\u043e\u0441\u0442\u043e \u0438\u0433\u043d\u043e\u0440\u0438\u0440\u0443\u0439 \u044d\u0442\u043e \u043f\u0438\u0441\u044c\u043c\u043e.',
      footerTagline:
        'Der Dritte &middot; \u041e\u0431\u0449\u0438\u0439 \u0434\u0440\u0443\u0433 \u0434\u043b\u044f \u0432\u0430\u0438\u043c\u043e\u043f\u043e\u043d\u0438\u043c\u0430\u043d\u0438\u044f.',
      footerLegal: '\u041f\u0440\u0430\u0432\u043e\u0432\u0430\u044f \u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u044f',
      footerPrivacy: '\u041a\u043e\u043d\u0444\u0438\u0434\u0435\u043d\u0446\u0438\u0430\u043b\u044c\u043d\u043e\u0441\u0442\u044c',
      footerTerms: '\u0423\u0441\u043b\u043e\u0432\u0438\u044f',
    },
    email_change: {
      subject: '\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438 \u043d\u043e\u0432\u0443\u044e \u043f\u043e\u0447\u0442\u0443',
      heading: '\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438 \u043d\u043e\u0432\u0443\u044e \u043f\u043e\u0447\u0442\u0443',
      preheader:
        '\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438 \u043d\u043e\u0432\u044b\u0439 \u0430\u0434\u0440\u0435\u0441 \u044d\u043b\u0435\u043a\u0442\u0440\u043e\u043d\u043d\u043e\u0439 \u043f\u043e\u0447\u0442\u044b \u0434\u043b\u044f Der Dritte.',
      bodyLines: [
        '\u0422\u044b \u0438\u0437\u043c\u0435\u043d\u0438\u043b(\u0430) \u0441\u0432\u043e\u0439 \u0430\u0434\u0440\u0435\u0441 \u044d\u043b\u0435\u043a\u0442\u0440\u043e\u043d\u043d\u043e\u0439 \u043f\u043e\u0447\u0442\u044b.',
        '\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438 \u043d\u043e\u0432\u044b\u0439 \u0430\u0434\u0440\u0435\u0441, \u043d\u0430\u0436\u0430\u0432 \u043a\u043d\u043e\u043f\u043a\u0443:',
      ],
      ctaLabel: '\u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044c',
      fallbackText:
        '\u0415\u0441\u043b\u0438 \u043a\u043d\u043e\u043f\u043a\u0430 \u043d\u0435 \u0440\u0430\u0431\u043e\u0442\u0430\u0435\u0442, \u0441\u043a\u043e\u043f\u0438\u0440\u0443\u0439 \u044d\u0442\u0443 \u0441\u0441\u044b\u043b\u043a\u0443 \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440:',
      footerIgnore:
        '\u0415\u0441\u043b\u0438 \u0442\u044b \u043d\u0435 \u043c\u0435\u043d\u044f\u043b(\u0430) \u043f\u043e\u0447\u0442\u0443, \u0441\u0432\u044f\u0436\u0438\u0441\u044c \u0441 \u043d\u0430\u043c\u0438.',
      footerTagline:
        'Der Dritte &middot; \u041e\u0431\u0449\u0438\u0439 \u0434\u0440\u0443\u0433 \u0434\u043b\u044f \u0432\u0437\u0430\u0438\u043c\u043e\u043f\u043e\u043d\u0438\u043c\u0430\u043d\u0438\u044f.',
      footerLegal: '\u041f\u0440\u0430\u0432\u043e\u0432\u0430\u044f \u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u044f',
      footerPrivacy: '\u041a\u043e\u043d\u0444\u0438\u0434\u0435\u043d\u0446\u0438\u0430\u043b\u044c\u043d\u043e\u0441\u0442\u044c',
      footerTerms: '\u0423\u0441\u043b\u043e\u0432\u0438\u044f',
    },
    invite: {
      subject: '\u0422\u0435\u0431\u044f \u043f\u0440\u0438\u0433\u043b\u0430\u0441\u0438\u043b\u0438 \u0432 Der Dritte',
      heading: '\u0422\u0435\u0431\u044f \u043f\u0440\u0438\u0433\u043b\u0430\u0441\u0438\u043b\u0438.',
      preheader:
        '\u041a\u0442\u043e-\u0442\u043e \u0445\u043e\u0447\u0435\u0442 \u043f\u043e\u0433\u043e\u0432\u043e\u0440\u0438\u0442\u044c \u0441 \u0442\u043e\u0431\u043e\u0439 \u0447\u0435\u0440\u0435\u0437 Der Dritte.',
      bodyLines: [
        '\u0422\u0435\u0431\u044f \u043f\u0440\u0438\u0433\u043b\u0430\u0441\u0438\u043b\u0438 \u0432 Der Dritte \u2013 \u043d\u0435\u0439\u0442\u0440\u0430\u043b\u044c\u043d\u044b\u0439 \u0441\u043f\u0443\u0442\u043d\u0438\u043a \u0434\u043b\u044f \u0441\u043b\u043e\u0436\u043d\u044b\u0445 \u0440\u0430\u0437\u0433\u043e\u0432\u043e\u0440\u043e\u0432.',
        '\u041d\u0430\u0436\u043c\u0438 \u043a\u043d\u043e\u043f\u043a\u0443, \u0447\u0442\u043e\u0431\u044b \u043f\u0440\u0438\u043d\u044f\u0442\u044c \u043f\u0440\u0438\u0433\u043b\u0430\u0448\u0435\u043d\u0438\u0435:',
      ],
      ctaLabel: '\u041f\u0440\u0438\u043d\u044f\u0442\u044c \u043f\u0440\u0438\u0433\u043b\u0430\u0448\u0435\u043d\u0438\u0435',
      fallbackText:
        '\u0415\u0441\u043b\u0438 \u043a\u043d\u043e\u043f\u043a\u0430 \u043d\u0435 \u0440\u0430\u0431\u043e\u0442\u0430\u0435\u0442, \u0441\u043a\u043e\u043f\u0438\u0440\u0443\u0439 \u044d\u0442\u0443 \u0441\u0441\u044b\u043b\u043a\u0443 \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440:',
      footerIgnore:
        '\u0415\u0441\u043b\u0438 \u0442\u044b \u043d\u0435 \u043e\u0436\u0438\u0434\u0430\u043b(\u0430) \u044d\u0442\u043e \u043f\u0440\u0438\u0433\u043b\u0430\u0448\u0435\u043d\u0438\u0435, \u043f\u0440\u043e\u0441\u0442\u043e \u0438\u0433\u043d\u043e\u0440\u0438\u0440\u0443\u0439 \u044d\u0442\u043e \u043f\u0438\u0441\u044c\u043c\u043e.',
      footerTagline:
        'Der Dritte &middot; \u041e\u0431\u0449\u0438\u0439 \u0434\u0440\u0443\u0433 \u0434\u043b\u044f \u0432\u0437\u0430\u0438\u043c\u043e\u043f\u043e\u043d\u0438\u043c\u0430\u043d\u0438\u044f.',
      footerLegal: '\u041f\u0440\u0430\u0432\u043e\u0432\u0430\u044f \u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u044f',
      footerPrivacy: '\u041a\u043e\u043d\u0444\u0438\u0434\u0435\u043d\u0446\u0438\u0430\u043b\u044c\u043d\u043e\u0441\u0442\u044c',
      footerTerms: '\u0423\u0441\u043b\u043e\u0432\u0438\u044f',
    },
  },
};

/** Resolve language, falling back to 'de' if unsupported. */
export function resolveLanguage(lang: string | undefined | null): SupportedLanguage {
  if (lang && SUPPORTED_LANGUAGES.includes(lang as SupportedLanguage)) {
    return lang as SupportedLanguage;
  }
  // Try 2-letter prefix (e.g. "de-AT" → "de")
  const prefix = lang?.slice(0, 2);
  if (prefix && SUPPORTED_LANGUAGES.includes(prefix as SupportedLanguage)) {
    return prefix as SupportedLanguage;
  }
  return DEFAULT_LANGUAGE;
}

/** Get email content for the given language and action type. */
export function getEmailContent(lang: SupportedLanguage, action: EmailActionType): EmailContent {
  return CONTENT[lang][action];
}
