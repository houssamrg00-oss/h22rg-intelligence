export const enDictionary = {
  brand: {
    name: 'H22RG Intelligence',
    tagline: 'Free Knowledge. Real Opportunities. Independent Intelligence.',
    missionSummary:
      'An independent multilingual publication making structured research, financial literacy, practical guides, and global analysis freely accessible to readers worldwide.',
  },
  nav: {
    latest: 'Latest',
    categories: 'Categories',
    reports: 'Reports',
    guides: 'Guides',
    about: 'About',
    search: 'Search',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    skipToContent: 'Skip to main content',
    primaryNavigation: 'Primary navigation',
    languageSelector: 'Select language',
  },
  theme: {
    switchToDark: 'Dark mode',
    switchToLight: 'Light mode',
    toggleLabel: 'Toggle color theme',
  },
  hero: {
    kicker: 'Independent Global Publication',
    headline: 'Free Knowledge. Real Opportunities. Independent Intelligence.',
    lead: 'H22RG Intelligence publishes clear, verified educational briefings across finance, entrepreneurship, technology, careers, and global affairs—open to every reader in English, French, and Arabic.',
    primaryCta: 'Explore Knowledge Domains',
    secondaryCta: 'Editorial Standards',
  },
  sections: {
    foundationBriefsTitle: 'Editorial Standards & Platform Briefs',
    foundationBriefsSubtitle:
      'Core editorial principles and structural previews establishing our Stage 02 reading layout.',
    categoriesTitle: 'Eight Core Knowledge Domains',
    categoriesSubtitle:
      'Structured editorial coverage spanning markets, enterprise, technology, careers, and international developments.',
    rtlShowcaseTitle: 'Multilingual & RTL Architecture',
    rtlShowcaseSubtitle:
      'Native English, French, and Arabic publishing with independent editorial workflows and full right-to-left typography.',
    viewAll: 'View domain',
    minRead: 'min read',
    by: 'By',
    previewLabel: 'Architecture preview',
    stageStatusTitle: 'Stage 02 Foundation Active',
    stageStatusBody:
      'Design system, responsive typography, multilingual routing, Arabic RTL layout, and accessible UI foundations are active. Database tables, authentication, CMS, and article library launch in subsequent stages.',
  },
  states: {
    loadingTitle: 'Loading publication view',
    loadingBody: 'Preparing layout and localized resources.',
    errorTitle: 'Unable to display this view',
    errorBody: 'An unexpected interface error occurred. You can retry or return to the homepage.',
    retry: 'Try again',
    backHome: 'Return to Homepage',
    emptyTitle: 'No publications available yet',
    emptyBody: 'Articles for this section will appear here once the editorial database is connected.',
    notFoundCode: '404',
    notFoundTitle: 'Page not found',
    notFoundBody: 'The requested page does not exist or has moved to a localized route.',
    routeScaffoldNote:
      'This route shell is wired in Stage 02 to validate multilingual navigation, RTL directionality, and layout responsiveness. Full dynamic content connects in Stages 03–04.',
  },
  footer: {
    categoriesHeading: 'Knowledge Domains',
    standardsHeading: 'Governance & Policies',
    languagesHeading: 'Edition Language',
    legalNote: 'All educational content is free to read. Sponsored placements, when introduced, are clearly labeled.',
    copyright: '© 2026 H22RG Intelligence. All rights reserved.',
    links: {
      about: 'About H22RG',
      editorialPolicy: 'Editorial Policy',
      factCheckingPolicy: 'Fact-Checking Policy',
      correctionsPolicy: 'Corrections Policy',
      advertisingDisclosure: 'Advertising Disclosure',
      privacyPolicy: 'Privacy Policy',
      cookiePolicy: 'Cookie Policy',
      termsOfUse: 'Terms of Use',
      contact: 'Contact',
    },
  },
  routes: {
    latest: 'Latest Articles',
    featured: 'Featured Articles',
    categories: 'Categories & Subcategories',
    reports: 'Research & Reports',
    guides: 'Educational Guides',
    search: 'Search Knowledge Base',
    author: 'Author Profile',
    article: 'Article Reader',
    staffPortal: 'Staff Portal',
  },
  auth: {
    kicker: 'Editorial & Governance Access',
    loginTitle: 'Staff Sign In',
    loginSubtitle:
      'Access is restricted to invited editorial, review, and governance personnel. Public account registration is disabled.',
    emailLabel: 'Work Email',
    passwordLabel: 'Password',
    signInAction: 'Sign In',
    signingIn: 'Verifying credentials...',
    signOutAction: 'Sign Out',
    forgotPasswordLink: 'Forgot password?',
    backToLogin: 'Back to Sign In',
    forgotTitle: 'Reset Staff Password',
    forgotSubtitle:
      'Enter your registered editorial email address. If an active account exists, a password recovery link will be sent.',
    sendResetAction: 'Send Recovery Link',
    sendingReset: 'Sending recovery link...',
    resetSentNotice:
      'If an active staff account matches that email, a password reset link has been dispatched.',
    resetTitle: 'Choose a New Password',
    resetSubtitle:
      'Passwords require at least 12 characters with uppercase, lowercase, numeric, and symbol characters.',
    newPasswordLabel: 'New Password',
    confirmPasswordLabel: 'Confirm Password',
    updatePasswordAction: 'Update Password',
    updatingPassword: 'Updating password...',
    passwordUpdatedNotice: 'Your password has been updated. You may now proceed.',
    verifyEmailTitle: 'Email Verification Required',
    verifyEmailSubtitle:
      'Staff access requires a confirmed email address before permissions or MFA challenges can be granted.',
    resendVerificationAction: 'Resend Verification Email',
    verificationSentNotice: 'If eligible, a fresh verification email has been sent.',
    mfaTitle: 'Multi-Factor Verification',
    mfaSubtitle:
      'Owner, Administrator, and Editor roles require authenticator-app (TOTP) verification (AAL2).',
    mfaEnrollAction: 'Set Up Authenticator App',
    mfaSecretLabel: 'Manual Setup Key',
    mfaCodeLabel: '6-Digit Authenticator Code',
    mfaVerifyAction: 'Verify Code',
    mfaVerifying: 'Verifying code...',
    unconfiguredTitle: 'Authentication Backend Not Connected',
    unconfiguredBody:
      'Set public VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables in a separate test or staging environment to enable sign-in.',
    unauthorizedTitle: 'Access Restricted',
    unauthorizedBody:
      'Your account does not hold the required verified role or active status for this area.',
    inactiveAccountBody: 'This staff account is currently deactivated. Contact an Owner or Administrator.',
    noRoleBody: 'Your profile has no assigned editorial role yet. Contact the Platform Owner or Administrator.',
  },
  studio: {
    title: 'Editorial & Governance Studio',
    subtitle: 'Role-verified workspace backed by Supabase RLS and Cloudflare Worker authorization.',
    overviewTab: 'Session & Permissions',
    editorialTab: 'Editorial Queue',
    usersTab: 'Staff & Roles',
    ownerTab: 'Owner Settings & Audit',
    roleLabel: 'Assigned Role',
    aalLabel: 'Session Assurance',
    backendLabel: 'Enforcement Mode',
    refreshAction: 'Refresh Session',
    bootstrapNoticeTitle: 'Initial Owner Bootstrap Status',
    bootstrapPendingBody:
      'No Owner role has been initialized yet. Use the server-side CLI (`scripts/bootstrap-owner.mjs`) or service_role RPC `bootstrap_initial_owner(target_user_id)` with the Owner user UUID.',
    bootstrapReadyBody: 'Initial Owner governance is locked and active.',
    noItemsBody: 'No records are visible for your current role or environment connection.',
  },
} as const;

export type TranslationDictionary = {
  brand: {name: string; tagline: string; missionSummary: string};
  nav: {
    latest: string;
    categories: string;
    reports: string;
    guides: string;
    about: string;
    search: string;
    openMenu: string;
    closeMenu: string;
    skipToContent: string;
    primaryNavigation: string;
    languageSelector: string;
  };
  theme: {switchToDark: string; switchToLight: string; toggleLabel: string};
  hero: {kicker: string; headline: string; lead: string; primaryCta: string; secondaryCta: string};
  sections: {
    foundationBriefsTitle: string;
    foundationBriefsSubtitle: string;
    categoriesTitle: string;
    categoriesSubtitle: string;
    rtlShowcaseTitle: string;
    rtlShowcaseSubtitle: string;
    viewAll: string;
    minRead: string;
    by: string;
    previewLabel: string;
    stageStatusTitle: string;
    stageStatusBody: string;
  };
  states: {
    loadingTitle: string;
    loadingBody: string;
    errorTitle: string;
    errorBody: string;
    retry: string;
    backHome: string;
    emptyTitle: string;
    emptyBody: string;
    notFoundCode: string;
    notFoundTitle: string;
    notFoundBody: string;
    routeScaffoldNote: string;
  };
  footer: {
    categoriesHeading: string;
    standardsHeading: string;
    languagesHeading: string;
    legalNote: string;
    copyright: string;
    links: {
      about: string;
      editorialPolicy: string;
      factCheckingPolicy: string;
      correctionsPolicy: string;
      advertisingDisclosure: string;
      privacyPolicy: string;
      cookiePolicy: string;
      termsOfUse: string;
      contact: string;
    };
  };
  routes: {
    latest: string;
    featured: string;
    categories: string;
    reports: string;
    guides: string;
    search: string;
    author: string;
    article: string;
    staffPortal: string;
  };
  auth: {
    kicker: string;
    loginTitle: string;
    loginSubtitle: string;
    emailLabel: string;
    passwordLabel: string;
    signInAction: string;
    signingIn: string;
    signOutAction: string;
    forgotPasswordLink: string;
    backToLogin: string;
    forgotTitle: string;
    forgotSubtitle: string;
    sendResetAction: string;
    sendingReset: string;
    resetSentNotice: string;
    resetTitle: string;
    resetSubtitle: string;
    newPasswordLabel: string;
    confirmPasswordLabel: string;
    updatePasswordAction: string;
    updatingPassword: string;
    passwordUpdatedNotice: string;
    verifyEmailTitle: string;
    verifyEmailSubtitle: string;
    resendVerificationAction: string;
    verificationSentNotice: string;
    mfaTitle: string;
    mfaSubtitle: string;
    mfaEnrollAction: string;
    mfaSecretLabel: string;
    mfaCodeLabel: string;
    mfaVerifyAction: string;
    mfaVerifying: string;
    unconfiguredTitle: string;
    unconfiguredBody: string;
    unauthorizedTitle: string;
    unauthorizedBody: string;
    inactiveAccountBody: string;
    noRoleBody: string;
  };
  studio: {
    title: string;
    subtitle: string;
    overviewTab: string;
    editorialTab: string;
    usersTab: string;
    ownerTab: string;
    roleLabel: string;
    aalLabel: string;
    backendLabel: string;
    refreshAction: string;
    bootstrapNoticeTitle: string;
    bootstrapPendingBody: string;
    bootstrapReadyBody: string;
    noItemsBody: string;
  };
};
