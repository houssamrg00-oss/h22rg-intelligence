import {TranslationDictionary} from '@/src/i18n/en';

export const frDictionary: TranslationDictionary = {
  brand: {
    name: 'H22RG Intelligence',
    tagline: 'Savoir Libre. Opportunités Réelles. Intelligence Indépendante.',
    missionSummary:
      'Une publication internationale indépendante rendant la recherche structurée, l’éducation financière, les guides pratiques et l’analyse mondiale librement accessibles à tous.',
  },
  nav: {
    latest: 'Récents',
    categories: 'Catégories',
    reports: 'Rapports',
    guides: 'Guides',
    about: 'À propos',
    search: 'Rechercher',
    openMenu: 'Ouvrir le menu de navigation',
    closeMenu: 'Fermer le menu de navigation',
    skipToContent: 'Aller au contenu principal',
    primaryNavigation: 'Navigation principale',
    languageSelector: 'Choisir la langue',
  },
  theme: {
    switchToDark: 'Mode sombre',
    switchToLight: 'Mode clair',
    toggleLabel: 'Changer le thème de couleur',
  },
  hero: {
    kicker: 'Publication Éducative Indépendante',
    headline: 'Savoir Libre. Opportunités Réelles. Intelligence Indépendante.',
    lead: 'H22RG Intelligence publie des analyses claires et vérifiées sur la finance, l’entrepreneuriat, la technologie, les carrières et les affaires mondiales—accessibles gratuitement en anglais, français et arabe.',
    primaryCta: 'Explorer les Domaines',
    secondaryCta: 'Normes Éditoriales',
  },
  sections: {
    foundationBriefsTitle: 'Normes Éditoriales & Dossiers Socles',
    foundationBriefsSubtitle:
      'Principes éditoriaux et aperçus structurels illustrant la mise en page de lecture de l’étape 02.',
    categoriesTitle: 'Huit Domaines Fondamentaux',
    categoriesSubtitle:
      'Une couverture éditoriale structurée des marchés, de l’entreprise, de la technologie, des carrières et de l’actualité internationale.',
    rtlShowcaseTitle: 'Architecture Multilingue & RTL',
    rtlShowcaseSubtitle:
      'Publication native en anglais, français et arabe avec flux éditoriaux indépendants et typographie droite-à-gauche complète.',
    viewAll: 'Voir le domaine',
    minRead: 'min de lecture',
    by: 'Par',
    previewLabel: 'Aperçu architectural',
    stageStatusTitle: 'Fondation Étape 02 Active',
    stageStatusBody:
      'Le système de design, la typographie adaptative, le routage multilingue, la mise en page arabe RTL et les composants accessibles sont opérationnels. Base de données, authentification, CMS et articles suivront dans les prochaines étapes.',
  },
  states: {
    loadingTitle: 'Chargement de la publication',
    loadingBody: 'Préparation de la mise en page et des ressources localisées.',
    errorTitle: 'Impossible d’afficher cette vue',
    errorBody:
      'Une erreur d’interface inattendue est survenue. Vous pouvez réessayer ou revenir à l’accueil.',
    retry: 'Réessayer',
    backHome: 'Retour à l’accueil',
    emptyTitle: 'Aucune publication disponible pour le moment',
    emptyBody:
      'Les articles de cette section apparaîtront ici dès que la base de données éditoriale sera connectée.',
    notFoundCode: '404',
    notFoundTitle: 'Page introuvable',
    notFoundBody:
      'La page demandée n’existe pas ou a été déplacée vers une route localisée.',
    routeScaffoldNote:
      'Cette structure de route est câblée à l’étape 02 pour valider la navigation multilingue, la direction RTL et l’ergonomie. Le contenu dynamique sera connecté aux étapes 03–04.',
  },
  footer: {
    categoriesHeading: 'Domaines de Savoir',
    standardsHeading: 'Gouvernance & Politiques',
    languagesHeading: 'Langue de l’Édition',
    legalNote:
      'Tout le contenu éducatif est librement accessible. Les emplacements sponsorisés éventuels sont clairement identifiés.',
    copyright: '© 2026 H22RG Intelligence. Tous droits réservés.',
    links: {
      about: 'À propos de H22RG',
      editorialPolicy: 'Politique Éditoriale',
      factCheckingPolicy: 'Vérification des Faits',
      correctionsPolicy: 'Politique de Corrections',
      advertisingDisclosure: 'Transparence Publicitaire',
      privacyPolicy: 'Confidentialité',
      cookiePolicy: 'Politique de Cookies',
      termsOfUse: 'Conditions d’Utilisation',
      contact: 'Contact',
    },
  },
  routes: {
    latest: 'Derniers Articles',
    featured: 'Articles à la Une',
    categories: 'Catégories & Sous-catégories',
    reports: 'Recherches & Rapports',
    guides: 'Guides Éducatifs',
    search: 'Rechercher dans la Base',
    author: 'Profil d’Auteur',
    article: 'Lecture d’Article',
    staffPortal: 'Portail Éditorial',
  },
  auth: {
    kicker: 'Accès Éditorial & Gouvernance',
    loginTitle: 'Connexion Équipe',
    loginSubtitle:
      'L’accès est réservé au personnel éditorial, aux réviseurs et à la gouvernance. L’inscription publique est désactivée.',
    emailLabel: 'E-mail professionnel',
    passwordLabel: 'Mot de passe',
    signInAction: 'Se connecter',
    signingIn: 'Vérification des identifiants...',
    signOutAction: 'Se déconnecter',
    forgotPasswordLink: 'Mot de passe oublié ?',
    backToLogin: 'Retour à la connexion',
    forgotTitle: 'Réinitialiser le mot de passe',
    forgotSubtitle:
      'Saisissez votre adresse e-mail éditoriale. Si un compte actif existe, un lien de récupération sera envoyé.',
    sendResetAction: 'Envoyer le lien',
    sendingReset: 'Envoi en cours...',
    resetSentNotice:
      'Si un compte actif correspond à cette adresse, un lien de réinitialisation a été envoyé.',
    resetTitle: 'Choisir un nouveau mot de passe',
    resetSubtitle:
      'Le mot de passe exige au moins 12 caractères avec majuscule, minuscule, chiffre et symbole.',
    newPasswordLabel: 'Nouveau mot de passe',
    confirmPasswordLabel: 'Confirmer le mot de passe',
    updatePasswordAction: 'Mettre à jour',
    updatingPassword: 'Mise à jour...',
    passwordUpdatedNotice: 'Votre mot de passe a été mis à jour.',
    verifyEmailTitle: 'Vérification d’e-mail requise',
    verifyEmailSubtitle:
      'L’accès nécessite une adresse e-mail confirmée avant toute attribution de rôle ou vérification MFA.',
    resendVerificationAction: 'Renvoyer l’e-mail de vérification',
    verificationSentNotice: 'Si éligible, un nouvel e-mail de vérification a été envoyé.',
    mfaTitle: 'Vérification Multi-Facteurs',
    mfaSubtitle:
      'Les rôles Propriétaire, Administrateur et Éditeur exigent une vérification TOTP (AAL2).',
    mfaEnrollAction: 'Configurer l’application d’authentification',
    mfaSecretLabel: 'Clé manuelle',
    mfaCodeLabel: 'Code à 6 chiffres',
    mfaVerifyAction: 'Vérifier le code',
    mfaVerifying: 'Vérification...',
    unconfiguredTitle: 'Backend d’authentification non connecté',
    unconfiguredBody:
      'Configurez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans un environnement de test ou de préproduction pour activer la connexion.',
    unauthorizedTitle: 'Accès Restreint',
    unauthorizedBody:
      'Votre compte ne dispose pas du rôle vérifié ou du statut actif requis pour cet espace.',
    inactiveAccountBody:
      'Ce compte est actuellement désactivé. Contactez un Propriétaire ou Administrateur.',
    noRoleBody:
      'Aucun rôle éditorial n’est encore attribué à ce profil. Contactez le Propriétaire ou Administrateur.',
  },
  studio: {
    title: 'Studio Éditorial & Gouvernance',
    subtitle: 'Espace vérifié par rôle, protégé par Supabase RLS et Cloudflare Worker.',
    overviewTab: 'Session & Permissions',
    editorialTab: 'File Éditoriale',
    usersTab: 'Équipe & Rôles',
    ownerTab: 'Paramètres Propriétaire & Audit',
    roleLabel: 'Rôle attribué',
    aalLabel: 'Niveau d’assurance',
    backendLabel: 'Mode de contrôle',
    refreshAction: 'Actualiser la session',
    bootstrapNoticeTitle: 'Statut d’initialisation Propriétaire',
    bootstrapPendingBody:
      'Aucun rôle Propriétaire n’est encore initialisé. Utilisez le script serveur `scripts/bootstrap-owner.mjs` avec la clé service_role.',
    bootstrapReadyBody: 'La gouvernance Propriétaire initiale est verrouillée et active.',
    noItemsBody: 'Aucun enregistrement visible pour votre rôle ou environnement actuel.',
  },
};
