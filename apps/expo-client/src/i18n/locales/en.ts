/**
 * English translations — the source of truth for translation keys.
 * Every other locale must provide exactly the same keys (enforced by `TranslationResource`).
 */
export const en = {
  common: {
    cancel: "Cancel",
    save: "Save",
    close: "Close",
    continue: "Continue",
    goBack: "Go Back",
    gotIt: "Got it",
    ok: "OK",
    error: "Error",
    retry: "Retry",
    tapToRetry: "Tap to Retry",
    or: "or",
    undo: "Undo",
    refreshFailed: "Couldn't refresh. Check your connection and try again.",
  },
  navigation: {
    goBack: "Go back",
    goHome: "Go to home",
    myProfile: "My Profile",
  },
  header: {
    logIn: "Log In",
    logInA11y: "Log in",
    getStarted: "Get Started",
    getStartedA11y: "Get started",
    myWishlistA11y: "My wishlist",
    accountMenuA11y: "Account menu",
    menu: {
      legal: "Privacy & legal",
      logout: "Log out",
    },
  },
  auth: {
    usernameLabel: "Username",
    emailLabel: "Email",
    passwordLabel: "Password",
    togglePasswordVisibility: "Toggle password visibility",
    sessionNotReady: {
      title: "You're signed in",
      message:
        "But we couldn't load your account. Please try again in a moment.",
    },
    login: {
      title: "Welcome Back!",
      subtitle: "Hi there! Great to see you. Log in to manage your wishlists.",
      googleButton: "Sign in with Google",
      submit: "Log In",
      switchToRegister: "Don't have an account yet? Join us!",
      missingFields: "Please enter both email and password.",
      failed:
        "We couldn't log you in just now. Please check your details or try again in a moment!",
    },
    register: {
      title: "Join Wishin",
      subtitle:
        "Don't have an account yet? Join Wishin and start sharing your dreams.",
      googleButton: "Sign up with Google",
      submit: "Sign Up",
      switchToLogin: "Already have an account? Log in!",
      legalConsent:
        "I accept the <notice>legal notice</notice> and I've read the <privacy>privacy policy</privacy>.",
      legalConsentA11y:
        "I accept the legal notice and I've read the privacy policy",
      ageConsent: "I'm at least 14 years old.",
      consentRequired: "Tick both boxes to create your account.",
      missingFields: "Please fill in all fields.",
      failed: "We couldn't create your account. Please try again!",
      googleFailed: "Google sign-up failed. Please try again!",
    },
    errors: {
      accountExists:
        "An account with this email already exists. Try logging in instead!",
      invalidCredentials: "Invalid credentials.",
    },
    google: {
      failed: "Google sign-in failed. Please try again!",
      accountConflict:
        "This Google account is linked to a different session open in your browser. Sign out of Wishin in your browser (or clear its site data) and try again.",
      incomplete: "Google sign-in couldn't be completed. Please try again.",
      cancelled: "Google sign-in was cancelled or failed. Please try again.",
      signInFailedTitle: "Sign In Failed",
    },
  },
  home: {
    tagline: "Share your wishes with the world",
    redirecting: "Redirecting to your dashboard...",
    returningToWishlist: "Taking you back to the wishlist...",
    almostThereTitle: "Almost there!",
    almostThereMessage:
      "Your registration is almost complete. Please wait for the profile setup feature.",
  },
  landing: {
    iframeTitle: "Wishin landing content — Features and Getting Started",
    iframeLabel: "Wishin landing content",
    tryApp: {
      title: "Try the App",
      body: "Wishin isn't available on Google Play or the App Store yet. While we get there, you can install the Android app directly from our latest release.",
      note: "Your device may ask you to allow installing apps from unknown sources. iOS is not supported yet.",
      download: "Download APK",
    },
    addToHome: {
      titleIos: "Add to Home Screen",
      titleMacos: "Add to Dock",
      intro:
        "Wishin isn't on the App Store yet, but you can use it as an app right now:",
      ios: {
        step1:
          "Tap your browser’s Share button (in Safari it may be inside the ••• menu).",
        step2: "Scroll down and tap “Add to Home Screen”.",
        step3:
          "Tap “Add”. Wishin will appear on your home screen like any other app.",
      },
      macos: {
        step1: "Open this page in Safari.",
        step2: "In the menu bar, choose File → Add to Dock.",
        step3: "Click “Add”. Wishin will open in its own window from the Dock.",
      },
    },
  },
  dashboard: {
    createTitle: "Create Your Wishlist",
    addItem: "Add Item",
    editItem: "Edit Item",
    shareWishlist: "Share Wishlist",
    editWishlist: "Edit Wishlist",
    actionsA11y: "Wishlist actions",
    closeItemModalA11y: "Close item modal",
    closeEditWishlistA11y: "Close edit wishlist modal",
    closeCreateWishlistA11y: "Close create wishlist modal",
    createFailed: "We couldn't create your wishlist. Please try again.",
    noWishlist: {
      title: "You don't have a wishlist yet",
      body: "Create one to share what you'd love to get. Or simply use Wishin to mark the gifts you buy from other people's lists.",
      create: "Create my wishlist",
    },
    shareMessage: "Check out my wishlist “{{title}}” on Wishin",
    linkCopied: "Link copied to clipboard",
    shareFailedTitle: "Share Failed",
    shareFailedMessage: "Could not share the wishlist link. Please try again.",
    emptyTitle: "Your wishlist is empty.",
    emptySubtitle: "Add your first item using the button below!",
    ownerFallback: "Owner",
    editAvatarA11y: "Edit profile picture",
    editUsernameA11y: "Edit username",
    removeItem: {
      title: "Remove Item",
      message: "Are you sure you want to remove this item?",
      confirm: "Remove",
      noWishlist: "Unable to delete: wishlist not found",
      failed: "Failed to remove the item. Please try again.",
    },
    username: {
      dialogTitle: "Edit Username",
      required: "Please enter a username so we know who you are! 😊",
      length:
        "Your username should be between 3 and 30 characters. Keep it short and sweet! ✨",
      format:
        "Only letters, numbers, spaces, and .-_ are allowed. Let's keep it simple! 🖋️",
      failed: "Oops! We couldn't update your username. Please try again. 🛠️",
    },
  },
  wishlistForm: {
    titleLabel: "Title*",
    titlePlaceholder: "e.g. Birthday 2026",
    descriptionLabel: "Description (Optional)",
    descriptionPlaceholder: "Tell people what this list is about...",
    create: "Create Wishlist",
    update: "Update Wishlist",
  },
  itemForm: {
    imageA11y: "Item image",
    nameLabel: "Name*",
    namePlaceholder: "Product name...",
    descriptionLabel: "Description",
    descriptionPlaceholder: "Product description...",
    priceLabel: "Price",
    unknownPrice: "I don't know the price",
    quantityLabel: "Quantity",
    unlimited: "Unlimited",
    urlLabel: "Link (URL)",
    priorityLabel: "Priority",
    add: "Add to List",
    save: "Save Changes",
    selectCurrency: "Select Currency",
    currencyOption: "{{name}} ({{code}})",
  },
  currencies: {
    euro: "Euro",
    usDollar: "US Dollar",
    britishPound: "British Pound",
    japaneseYen: "Japanese Yen",
  },
  priority: {
    low: "LOW",
    medium: "MEDIUM",
    high: "HIGH",
    urgent: "URGENT",
    a11y: "Priority: {{label}}",
  },
  itemSort: {
    label: "Sort by",
    priority: "Priority",
    date: "Newest",
    price: "Price",
    optionA11y: "Sort by {{label}}",
  },
  item: {
    price:
      "{{symbol}} {{amount, number(minimumFractionDigits: 2; maximumFractionDigits: 2)}}",
    reserved: "RESERVED",
    gotIt: "got it!",
    viewOnlineA11y: "View Online, {{name}}",
    openLinkA11y: "Open link",
    editA11y: "Edit item",
    deleteA11y: "Delete item",
    closeDetailsA11y: "Close item details",
    quantityShort: "Qty: {{quantity}}",
    quantityMultiplier: "× {{quantity}}",
    viewOnline: "View online",
    priceLabel: "Price",
    quantityLabel: "Quantity",
    availableLabel: "Available",
    detailsA11y: "View details, {{name}}",
    priorityLabel: "Priority",
    descriptionLabel: "Description",
    priceUnknown: "—",
    unlimitedQuantity: "Never enough!",
    edit: "Edit Item",
    links: {
      couldNotOpen: "Could not open link.",
      onlyWeb: "Only web links (http/https) are supported.",
      cannotOpen: "Cannot open this link: {{url}}",
    },
    purchase: {
      success: "Awesome! You've marked 1 x {{name}} as purchased.",
      successAfterSignIn:
        "You're signed in, and we've marked 1 x {{name}} as purchased.",
      ownWishlist:
        "This is your own wishlist, so we didn't mark anything as purchased.",
      noLongerAvailable:
        "{{name}} is no longer available, so we didn't mark it as purchased.",
      itemGone:
        "The gift you picked is no longer available, so we didn't mark it as purchased.",
      undone: "Purchase undone successfully.",
      failedTitle: "Purchase Failed",
      failedAfterSignInTitle: "You're signed in, but we couldn't mark it",
      tapAgain: 'When you can, tap "got it!" on {{name}} again.',
      undoFailedTitle: "Undo Failed",
      guestSessionFailed: "Failed to create guest session.",
    },
  },
  publicWishlist: {
    unknownOwner: "Unknown",
    notFound: "Wishlist not found.",
    empty: "No items in this wishlist yet.",
  },
  spoiler: {
    title: "Spoiler Alert!",
    message:
      "Careful! Continuing might spoil the surprise of your own wishlist.",
    confirmTitle: "Are you sure?",
    confirmMessage:
      "You're about to see everything, including reserved and purchased items. Ready?",
  },
  loginSuggestion: {
    title: "Almost there!",
    subtitle: "Ready to gift?",
    heading: "Don't lose your progress!",
    body: "Your gift will be counted for the stats! However, guest info stays only on this device. Sign in to make sure you don't lose your history or the chance to change your mind later.",
    later: "Maybe later",
    guest: "Guest",
    signIn: "Sign In",
  },
  imagePicker: {
    addPhoto: "Add Photo",
    addPhotoA11y: "Add photo",
    processing: "Processing…",
    sourceTitle: "Select Photo Source",
    takePhoto: "Take Photo",
    chooseFromGallery: "Choose from Gallery",
    permissionTitle: "Permission Required",
    galleryPermission:
      "Permission to access the photo gallery is required to add images to your items.",
    cameraPermission:
      "Permission to access the camera is required to take photos of your items.",
    uploadPermission:
      "Permission to access the photo gallery is required to upload images.",
    pickFailed: "Failed to pick an image. Please try again.",
    photoFailed: "Failed to take a photo. Please try again.",
    notAnImageTitle: "That's not an image",
    notAnImageMessage: "Please choose a photo (JPG, PNG, WebP…).",
  },
  imageUploadErrors: {
    offlineTitle: "No connection",
    offlineMessage:
      "Your device seems to be offline. Check your connection and try again.",
    sessionExpiredTitle: "Your session has expired",
    sessionExpiredMessage: "Sign in again and try once more.",
    tooLargeTitle: "Image too large",
    tooLargeMessage:
      "This image is too big for us. Try a smaller one, or take a screenshot of it.",
    unsupportedFormatTitle: "Format not supported",
    unsupportedFormatMessage:
      "We can't use this image format. Try a JPG or PNG photo.",
    serverTitle: "Our server is having trouble",
    serverMessage:
      "It's not you: our server couldn't save the image. Please try again in a few minutes.",
    unknownTitle: "Oops, that's on us",
    unknownMessage:
      "It's not you: something went wrong on our side. You can try again.",
    reference: "We've been notified. Reference code: {{reference}}",
  },
  errors: {
    nameTooShort:
      "Oops! The name is a bit too short. It needs at least 3 characters to look great on your list! ✨",
    nameTooLong:
      "Whoa! That's a long name. Try keeping it under 100 characters so it fits perfectly! 📏",
    invalidUrl:
      "That link doesn't look right. Paste the full web address, like https://shop.com/item 🔗",
    wishlistNotFound:
      "We couldn't find your wishlist. Please try refreshing the page! 🔄",
    itemNotFound:
      "Couldn’t find that wishlist item. It might have been removed! 🕵️‍♂️",
    itemUnavailable:
      "Someone got there first! There aren't enough units of this item left. 🎁",
    network:
      "It seems like there's a connection issue. Please check your internet and try again! 📡",
    imageUpload:
      "We had some trouble with the image. Want to try again or save without it? 🖼️",
    unknown: "Something went wrong on our end. Could you please try again? 🛠️",
  },
  errorScreens: {
    generalTitle: "Something went wrong",
    generalMessage:
      "An unexpected error occurred. Please try restarting the application.",
    configTitle: "We couldn't start",
    configMessage:
      "It's not you: something went wrong on our side while starting Wishin. Please try again in a moment.",
    configReported: "We've been notified.",
    tryAgain: "Try Again",
  },
  legal: {
    lastUpdated: "Last updated: {{date}}",
    acceptance: {
      title: "Before you continue",
      message:
        "To use Wishin with your account, please accept our legal notice and confirm your age.",
      continue: "Continue",
      logout: "Log out",
      saveFailed: "We couldn't save your acceptance. Please try again.",
    },
    otherDocuments: "Other legal documents",
    contact: "Contact",
    notFound: {
      title: "Page not found",
      message: "This legal document doesn't exist.",
    },
    documents: {
      "legal-notice": {
        title: "Legal notice",
        sections: {
          owner: {
            title: "Who runs Wishin",
            body: `Wishin is a personal, non-commercial project created and run by {{ownerName}}, a private individual.

Contact: {{contactEmail}}

Wishin is free, shows no advertising and earns no income, so it is not an economic activity. If that ever changes, this notice will be updated beforehand with the details the law requires.`,
          },
          purpose: {
            title: "What Wishin is",
            body: `Wishin lets you create wishlists and share them with a link. The people you share them with can mark gifts as bought, so nobody gives the same present twice. Reserving gifts is coming soon.

Wishin is in active development and is offered as a public demo: features may change, and there may be errors or interruptions. Please don't use it as the only place where you keep information that matters to you.`,
          },
          terms: {
            title: "Using Wishin",
            body: `By using Wishin you agree to:
- Give truthful information when you create an account, and keep your password safe.
- Use Wishin lawfully, without publishing content that is offensive, infringes other people's rights or includes other people's personal data without their consent.
- Not try to access other users' data or interfere with the service.

The content you add (texts, images and links) is still yours. You only allow Wishin to store it and show it to the people you share it with, so the service can work. Content that breaks these rules may be removed, and the accounts involved closed.`,
          },
          liability: {
            title: "Liability",
            body: `Wishin is provided as it is, free of charge, without any guarantee that it will always be available. Wishin is not a shop: it doesn't sell anything or handle payments. Links to other websites, such as the shop of a gift, are added by users, and Wishin is not responsible for their content or for purchases made there.

If you find content you think is unlawful, write to {{contactEmail}}: it will be reviewed and, if appropriate, removed.`,
          },
          law: {
            title: "Applicable law",
            body: "This notice is governed by Spanish law. If you are a consumer, this doesn't take away the protection the law of your country of residence gives you.",
          },
        },
      },
      privacy: {
        title: "Privacy policy",
        sections: {
          controller: {
            title: "Who is responsible for your data",
            body: `The controller of your personal data is {{ownerName}}, who runs Wishin as a personal, non-commercial project.

For anything related to your data, write to {{contactEmail}}.`,
          },
          data: {
            title: "What data we process",
            body: `Only the data Wishin needs to work:
- Account: your email address and your password, which is stored as a secure hash, so nobody can read it. If you sign in with Google, Google gives us your email address and the name on your Google account.
- Acceptance of the legal notice: the version you accepted and when, so we can prove it.
- Profile: your username and, if you add one, your profile picture.
- Wishlists: the lists and gifts you create, with their descriptions, prices, links and images.
- Purchases: the gifts you mark as bought in other people's wishlists. So you can do this without an account, Wishin creates an anonymous guest session that isn't linked to your identity.
- Technical data: to keep you signed in and protect the service, our hosting provider records data about your sessions, such as the IP address, device and browser.
- Error reports: when something fails, a report is sent with your user ID (never your email or name), your device and browser, and the steps that led to the error. In the mobile app, it may also include a recording of the screen in which all texts and images are hidden; the website never records the screen.

We don't use your data for advertising, we don't build profiles of you and we never sell it.`,
          },
          visibility: {
            title: "Who can see your content",
            body: `- Your wishlist can be seen by anyone who has its link, together with your username and profile picture. Private wishlists, visible only to you, are coming soon.
- When someone marks a gift from your wishlist as bought, Wishin doesn't tell you who did it, so the surprise is kept.

Keep this in mind before adding anything personal to a wishlist you share.`,
          },
          purposes: {
            title: "Why we process it",
            body: `- To provide the service (your account and wishlists, sharing them and marking gifts as bought), because it's necessary to provide the service you ask for (article 6.1.b of the GDPR).
- To keep Wishin secure and fix errors, based on our legitimate interest in the service working correctly and securely (article 6.1.f of the GDPR). Error reports are designed to contain as little data as possible.
- To answer your messages and requests, including when you exercise your rights (articles 6.1.b and 6.1.c of the GDPR).

Wishin doesn't make automated decisions with legal effects on you.`,
          },
          recipients: {
            title: "Who we share it with",
            body: `Wishin relies on these providers, who only process your data on our behalf and following our instructions:
- Appwrite (Appwrite Cloud): hosting, database, file storage and sign-in. Your data is stored in Frankfurt, Germany.
- Sentry (Functional Software, Inc.): error reports, stored in the European Union.

If you sign in with Google, Google acts as an independent controller under its own privacy policy.

Some of these companies are based outside the European Economic Area. If they ever access your data from there, the transfer is covered by the safeguards of the GDPR, such as the EU-US Data Privacy Framework or the European Commission's standard contractual clauses.

We will only give your data to public authorities when the law requires it.`,
          },
          retention: {
            title: "How long we keep it",
            body: `- Account, profile and wishlists: while your account exists. When you delete it, we erase them within one month at most.
- Purchases you marked in other people's wishlists: when you delete your account, they are unlinked from it. Those wishlists stay correct, without any data that identifies you.
- Error reports: up to 90 days.
- Messages you send us: as long as we need to handle them.

Our providers' backups may keep a copy for a short additional period until it is overwritten.`,
          },
          rights: {
            title: "Your rights",
            body: `You can access your data, correct it, erase it, object to its processing or ask us to restrict it, and get a copy in a portable format.

You can change your username, profile picture and wishlists at any time in the app. To delete your account or exercise any other right, write to {{contactEmail}} from your account's email address, so we can check that the request is yours. We'll reply within one month.

If you think we haven't handled your data properly, you can file a complaint with the Spanish Data Protection Agency (www.aepd.es) or with the authority of your country.`,
          },
          minors: {
            title: "Minimum age",
            body: "You must be at least 14 years old to create an account. If we learn that an account belongs to someone younger, we'll delete it.",
          },
          security: {
            title: "Security",
            body: `- All communication with Wishin is encrypted (HTTPS).
- Passwords are stored as a secure hash, so nobody can read them.
- Every wishlist, gift and image has permissions that control who can see or change it.
- Error reports identify you only by your user ID, and the mobile app's screen recordings hide all texts and images.

No system is completely secure. If a security breach put your data at risk, we would notify the data protection authority and, when the law requires it, you.`,
          },
          changes: {
            title: "Changes to this policy",
            body: "If this policy changes, we'll publish the new version on this page with its date. If the change is important, we'll also let you know in the app or by email.",
          },
        },
      },
      cookies: {
        title: "Cookie policy",
        sections: {
          what: {
            title: "What cookies are",
            body: "Cookies are small files that a website stores in your browser. Websites can also store information in your browser in other similar ways, such as local storage. This policy covers all of them.",
          },
          used: {
            title: "What Wishin uses",
            body: `Wishin only uses the technical storage it needs to work. It uses no cookies for analytics or advertising, and doesn't track you across other websites:
- Session (a cookie from our sign-in provider and the "cookieFallback" entry in local storage): keeps you signed in. It lasts until you log out or the session expires.
- Pending purchase ("wishin.pendingPurchase" in session storage): remembers the gift you were buying while you sign in, so you don't have to start again. It's deleted when you close the tab.
- Acceptance pending at sign-up ("wishin.pendingLegalAcceptance" in session storage): remembers that you ticked the boxes in the sign-up form until your account exists, so you aren't asked twice. It stops being valid after 15 minutes, and is deleted once used or when you close the tab.

The mobile app keeps your session on your device. When an error happens, it also keeps a recording of the moments before it, with all texts and images hidden, to send it with the error report.`,
          },
          thirdParties: {
            title: "Third-party services",
            body: "Wishin serves its own fonts and styles, so visiting it doesn't connect you to other services. If you sign in with Google, you do it on Google's page, which uses its own cookies under Google's policies.",
          },
          manage: {
            title: "How to delete them",
            body: "You can delete this information at any time by logging out or from your browser settings. If you do, you'll be logged out of Wishin.",
          },
        },
      },
    },
  },
};
