import type { TranslationResource } from "../types";

/**
 * Spanish translations. Must mirror the keys of the English resource.
 */
export const es: TranslationResource = {
  common: {
    cancel: "Cancelar",
    save: "Guardar",
    close: "Cerrar",
    continue: "Continuar",
    goBack: "Volver",
    gotIt: "¡Entendido!",
    ok: "OK",
    error: "Error",
    retry: "Reintentar",
    tapToRetry: "Toca para volver a intentarlo",
    or: "o",
    undo: "Deshacer",
    refreshFailed:
      "No se pudo actualizar. Revisa tu conexión e inténtalo de nuevo.",
  },
  navigation: {
    goBack: "Volver atrás",
    goHome: "Ir al inicio",
    myProfile: "Mi perfil",
  },
  header: {
    logIn: "Entrar",
    logInA11y: "Iniciar sesión",
    getStarted: "Empezar",
    getStartedA11y: "Empezar",
    myWishlistA11y: "Mi lista de deseos",
    accountMenuA11y: "Menú de la cuenta",
    menu: {
      legal: "Privacidad y legal",
      logout: "Cerrar sesión",
    },
  },
  auth: {
    usernameLabel: "Nombre de usuario",
    emailLabel: "Correo electrónico",
    passwordLabel: "Contraseña",
    togglePasswordVisibility: "Mostrar u ocultar contraseña",
    sessionNotReady: {
      title: "Ya has iniciado sesión",
      message:
        "Pero no hemos podido cargar tu cuenta. Inténtalo de nuevo en un momento.",
    },
    login: {
      title: "¡Hola de nuevo!",
      subtitle: "¡Qué alegría verte por aquí! Entra y sigue con tus listas.",
      googleButton: "Iniciar sesión con Google",
      submit: "Iniciar sesión",
      switchToRegister: "¿Todavía no tienes cuenta? ¡Únete, te esperamos!",
      missingFields: "¡Ups! Necesitamos tu correo y tu contraseña para entrar.",
      failed:
        "Vaya, no hemos podido iniciar tu sesión. Revisa tus datos o prueba de nuevo en un ratito.",
    },
    register: {
      title: "Únete a Wishin",
      subtitle:
        "Crea tu cuenta en un momento y empieza a compartir tus deseos con quien más quieres.",
      googleButton: "Registrarse con Google",
      submit: "Registrarse",
      switchToLogin: "¿Ya tienes cuenta? ¡Inicia sesión!",
      legalConsent:
        "Acepto el <notice>aviso legal</notice> y he leído la <privacy>política de privacidad</privacy>.",
      legalConsentA11y:
        "Acepto el aviso legal y he leído la política de privacidad",
      ageConsent: "Tengo al menos 14 años.",
      consentRequired: "Marca las dos casillas para crear tu cuenta.",
      missingFields: "¡Casi lo tienes! Solo falta rellenar todos los campos.",
      failed: "Vaya, no hemos podido crear tu cuenta. ¿Lo intentamos otra vez?",
      googleFailed:
        "Ups, el registro con Google no ha salido bien. ¿Lo intentamos otra vez?",
    },
    errors: {
      accountExists:
        "¡Ya tienes una cuenta con este correo! Prueba a iniciar sesión.",
      invalidCredentials: "Credenciales inválidas.",
    },
    google: {
      failed:
        "Ups, no hemos podido entrar con Google. ¿Lo intentamos otra vez?",
      accountConflict:
        "Parece que esta cuenta de Google está ligada a otra sesión abierta en tu navegador. Cierra la sesión de Wishin allí (o borra los datos del sitio) y vuelve a probar.",
      incomplete:
        "No hemos podido terminar de conectar con Google. ¿Lo intentamos otra vez?",
      cancelled:
        "Se ha cancelado el inicio de sesión con Google o algo no ha ido bien. ¿Probamos de nuevo?",
      signInFailedTitle: "Vaya, no hemos podido entrar",
    },
  },
  home: {
    tagline: "Comparte tus deseos con el mundo",
    redirecting: "Llevándote a tus listas...",
    returningToWishlist: "Volviendo a la lista...",
    almostThereTitle: "¡Ya casi está!",
    almostThereMessage:
      "Tu registro está casi listo. ¡Muy pronto podrás terminar de configurar tu perfil!",
  },
  landing: {
    iframeTitle: "Contenido de Wishin — Funciones y primeros pasos",
    iframeLabel: "Contenido de la página de inicio de Wishin",
    tryApp: {
      title: "Prueba la app",
      body: "Wishin todavía no está en Google Play ni en la App Store, ¡pero estamos en ello! Mientras tanto, puedes instalar la app de Android directamente desde nuestra última versión.",
      note: "Puede que tu móvil te pida permiso para instalar apps de orígenes desconocidos; es normal. La versión para iOS llegará más adelante.",
      download: "Descargar APK",
    },
    addToHome: {
      titleIos: "Añadir a pantalla de inicio",
      titleMacos: "Añadir al Dock",
      intro:
        "Wishin aún no está en la App Store, ¡pero ya puedes tenerla como una app más! Así de fácil:",
      ios: {
        step1:
          "Toca el botón Compartir de tu navegador (en Safari puede estar dentro del menú •••).",
        step2: "Desplázate hacia abajo y toca «Añadir a pantalla de inicio».",
        step3:
          "Toca «Añadir». ¡Listo! Wishin aparecerá en tu pantalla de inicio como cualquier otra app.",
      },
      macos: {
        step1: "Abre esta página en Safari.",
        step2: "En la barra de menús, elige Archivo → Añadir al Dock.",
        step3:
          "Haz clic en «Añadir». ¡Listo! Wishin se abrirá en su propia ventana desde el Dock.",
      },
    },
  },
  dashboard: {
    createTitle: "Crea tu lista de deseos",
    addItem: "Añadir artículo",
    editItem: "Editar artículo",
    shareWishlist: "Compartir lista",
    editWishlist: "Editar lista",
    actionsA11y: "Acciones de la lista",
    closeItemModalA11y: "Cerrar ventana del artículo",
    closeEditWishlistA11y: "Cerrar ventana de edición de la lista",
    closeCreateWishlistA11y: "Cerrar ventana de creación de la lista",
    createFailed:
      "Vaya, no hemos podido crear tu lista. ¿Lo intentamos otra vez?",
    noWishlist: {
      title: "Todavía no tienes ninguna lista",
      body: "Crea una para compartir lo que te haría ilusión. O usa Wishin solo para marcar los regalos que compras de las listas de otras personas.",
      create: "Crear mi lista",
    },
    shareMessage: "Echa un vistazo a mi lista «{{title}}» en Wishin",
    linkCopied: "¡Enlace copiado! Ya puedes compartirlo 🎉",
    shareFailedTitle: "Vaya, no hemos podido compartirla",
    shareFailedMessage:
      "No hemos podido compartir el enlace de tu lista. ¿Lo intentamos otra vez?",
    emptyTitle: "Tu lista todavía está vacía... ¡por ahora!",
    emptySubtitle: "Pulsa el botón de abajo y añade tu primer deseo ✨",
    ownerFallback: "Tú",
    editAvatarA11y: "Editar foto de perfil",
    editUsernameA11y: "Editar nombre de usuario",
    removeItem: {
      title: "Eliminar artículo",
      message: "¿Seguro que quieres quitar este deseo de tu lista?",
      confirm: "Eliminar",
      noWishlist:
        "No hemos encontrado tu lista, así que no podemos eliminarlo.",
      failed: "Vaya, no hemos podido eliminarlo. ¿Lo intentamos otra vez?",
    },
    username: {
      dialogTitle: "Editar nombre de usuario",
      required: "¡Dinos cómo quieres que te llamemos! 😊",
      length:
        "Tu nombre de usuario necesita entre 3 y 30 caracteres. ¡Corto y bonito! ✨",
      format: "Usa solo letras, números, espacios y .-_ ¡Mejor sencillito! 🖋️",
      failed:
        "¡Vaya! No hemos podido cambiar tu nombre de usuario. ¿Lo intentamos otra vez? 🛠️",
    },
  },
  wishlistForm: {
    titleLabel: "Título*",
    titlePlaceholder: "p. ej. Cumpleaños 2026",
    descriptionLabel: "Descripción (opcional)",
    descriptionPlaceholder:
      "Cuenta de qué va esta lista: un cumple, una boda, porque sí...",
    create: "Crear lista",
    update: "Actualizar lista",
  },
  itemForm: {
    imageA11y: "Imagen del artículo",
    nameLabel: "Nombre*",
    namePlaceholder: "¿Qué te gustaría?",
    descriptionLabel: "Descripción",
    descriptionPlaceholder: "Talla, color, modelo... cualquier pista ayuda",
    priceLabel: "Precio",
    unknownPrice: "No sé el precio",
    quantityLabel: "Cantidad",
    unlimited: "Ilimitada",
    urlLabel: "Enlace (URL)",
    priorityLabel: "Prioridad",
    add: "Añadir a la lista",
    save: "Guardar cambios",
    selectCurrency: "Elige la moneda",
    currencyOption: "{{name}} ({{code}})",
  },
  currencies: {
    euro: "Euro",
    usDollar: "Dólar estadounidense",
    britishPound: "Libra esterlina",
    japaneseYen: "Yen japonés",
  },
  priority: {
    low: "BAJA",
    medium: "MEDIA",
    high: "ALTA",
    urgent: "URGENTE",
    a11y: "Prioridad: {{label}}",
  },
  itemSort: {
    label: "Ordenar por",
    priority: "Prioridad",
    date: "Recientes",
    price: "Precio",
    optionA11y: "Ordenar por {{label}}",
  },
  item: {
    price:
      "{{amount, number(minimumFractionDigits: 2; maximumFractionDigits: 2)}} {{symbol}}",
    reserved: "RESERVADO",
    gotIt: "¡lo tengo!",
    viewOnlineA11y: "Ver en línea, {{name}}",
    openLinkA11y: "Abrir enlace",
    editA11y: "Editar artículo",
    deleteA11y: "Eliminar artículo",
    closeDetailsA11y: "Cerrar detalles del artículo",
    quantityShort: "Cant.: {{quantity}}",
    quantityMultiplier: "× {{quantity}}",
    viewOnline: "Ver online",
    priceLabel: "Precio",
    quantityLabel: "Cantidad",
    availableLabel: "Disponibles",
    detailsA11y: "Ver detalles, {{name}}",
    priorityLabel: "Prioridad",
    descriptionLabel: "Descripción",
    priceUnknown: "—",
    unlimitedQuantity: "¡Nunca es suficiente!",
    edit: "Editar artículo",
    links: {
      couldNotOpen: "Vaya, no hemos podido abrir el enlace.",
      onlyWeb: "Solo podemos abrir enlaces web (http/https).",
      cannotOpen: "Vaya, no hemos podido abrir este enlace: {{url}}",
    },
    purchase: {
      success:
        "¡Genial! Has marcado 1 x {{name}} como comprado. ¡Qué buen regalo! 🎁",
      successAfterSignIn:
        "¡Ya has iniciado sesión y hemos marcado 1 x {{name}} como comprado! 🎁",
      ownWishlist:
        "Esta es tu propia lista, así que no hemos marcado nada como comprado.",
      noLongerAvailable:
        "{{name}} ya no está disponible, así que no lo hemos marcado como comprado.",
      itemGone:
        "El regalo que elegiste ya no está disponible, así que no lo hemos marcado como comprado.",
      undone: "¡Hecho! Hemos deshecho la compra.",
      failedTitle: "Vaya, no hemos podido marcarlo",
      failedAfterSignInTitle:
        "Ya has iniciado sesión, pero no hemos podido marcarlo",
      tapAgain: "Cuando puedas, vuelve a pulsar «¡lo tengo!» en {{name}}.",
      undoFailedTitle: "Vaya, no hemos podido deshacerlo",
      guestSessionFailed:
        "No hemos podido prepararte una sesión de invitado. ¿Lo intentamos otra vez?",
    },
  },
  publicWishlist: {
    unknownOwner: "Anónimo",
    notFound: "Vaya, no encontramos esta lista de deseos. 🤔",
    empty: "Esta lista todavía está vacía. ¡Vuelve pronto!",
  },
  spoiler: {
    title: "¡Alerta de spoiler!",
    message:
      "¡Ojo! Si sigues, podrías descubrir qué te van a regalar y adiós sorpresa. 🙈",
    confirmTitle: "¿Seguro, seguro?",
    confirmMessage:
      "Vas a verlo todo, también lo que ya está reservado o comprado. ¿Seguimos?",
  },
  loginSuggestion: {
    title: "¡Ya casi está!",
    subtitle: "¡Qué ganas de regalar!",
    heading: "¡No pierdas tu progreso!",
    body: "Tu regalo contará igual, pero como invitado solo lo recordamos en este dispositivo. Si inicias sesión, guardaremos tu historial y podrás cambiar de idea cuando quieras.",
    later: "Quizá más tarde",
    guest: "Seguir sin cuenta",
    signIn: "Iniciar sesión",
  },
  imagePicker: {
    addPhoto: "Añadir foto",
    addPhotoA11y: "Añadir foto",
    processing: "Procesando…",
    sourceTitle: "¿De dónde sacamos la foto?",
    takePhoto: "Hacer foto",
    chooseFromGallery: "Elegir de la galería",
    permissionTitle: "Necesitamos tu permiso",
    galleryPermission:
      "Para añadir fotos a tus deseos, déjanos acceder a tu galería. 📷",
    cameraPermission:
      "Para hacer fotos de tus deseos, déjanos usar la cámara. 📸",
    uploadPermission: "Para subir una foto, déjanos acceder a tu galería. 📷",
    pickFailed: "Vaya, no hemos podido coger esa imagen. ¿Probamos con otra?",
    photoFailed:
      "Vaya, no hemos podido hacer la foto. ¿Lo intentamos otra vez?",
    notAnImageTitle: "Eso no es una imagen",
    notAnImageMessage: "Elige una foto (JPG, PNG, WebP…).",
  },
  imageUploadErrors: {
    offlineTitle: "Sin conexión",
    offlineMessage:
      "Parece que no tienes conexión a internet. Compruébala y vuelve a intentarlo.",
    sessionExpiredTitle: "Tu sesión ha caducado",
    sessionExpiredMessage: "Vuelve a iniciar sesión e inténtalo de nuevo.",
    tooLargeTitle: "La imagen es demasiado grande",
    tooLargeMessage:
      "Esta imagen es demasiado grande para nosotros. Prueba con una más pequeña o hazle una captura.",
    unsupportedFormatTitle: "Formato no compatible",
    unsupportedFormatMessage:
      "No podemos usar este formato de imagen. Prueba con una foto en JPG o PNG.",
    serverTitle: "Nuestro servidor está fallando",
    serverMessage:
      "No es culpa tuya: nuestro servidor no ha podido guardar la imagen. Inténtalo de nuevo en unos minutos.",
    unknownTitle: "Ups, el fallo es nuestro",
    unknownMessage:
      "No es culpa tuya: algo ha fallado por nuestra parte. Puedes volver a intentarlo.",
    reference:
      "Ya nos ha llegado el aviso. Código de referencia: {{reference}}",
  },
  errors: {
    nameTooShort:
      "¡Uy! Ese nombre se queda cortito. Ponle al menos 3 caracteres para que luzca en tu lista. ✨",
    nameTooLong:
      "¡Uf, qué nombre tan largo! Déjalo en menos de 100 caracteres para que quepa perfecto. 📏",
    invalidUrl:
      "Ese enlace no parece válido. Pega la dirección completa, por ejemplo https://tienda.com/articulo 🔗",
    wishlistNotFound:
      "No encontramos tu lista de deseos. ¡Prueba a recargar la página! 🔄",
    itemNotFound:
      "No encontramos ese deseo. ¡Puede que ya no esté en la lista! 🕵️",
    itemUnavailable:
      "¡Alguien se te ha adelantado! No quedan suficientes unidades de este artículo. 🎁",
    network:
      "Parece que no hay conexión. Revisa tu internet y lo volvemos a intentar. 📡",
    imageUpload:
      "La imagen se nos ha resistido. ¿Lo intentamos otra vez o guardas sin ella? 🖼️",
    unknown:
      "Ups, algo ha fallado por nuestra parte. ¿Lo intentamos otra vez? 🛠️",
  },
  errorScreens: {
    generalTitle: "Ups, algo ha salido mal",
    generalMessage:
      "Ha pasado algo que no esperábamos. Prueba a cerrar y volver a abrir la app, ¡seguro que se arregla!",
    configTitle: "No hemos podido arrancar",
    configMessage:
      "No es culpa tuya: algo ha fallado por nuestra parte al iniciar Wishin. Vuelve a intentarlo en un momento.",
    configReported: "Ya nos ha llegado el aviso.",
    tryAgain: "Volver a intentarlo",
  },
  legal: {
    lastUpdated: "Última actualización: {{date}}",
    acceptance: {
      title: "Antes de continuar",
      message:
        "Para usar Wishin con tu cuenta, acepta nuestro aviso legal y confirma tu edad.",
      continue: "Continuar",
      logout: "Cerrar sesión",
      saveFailed: "No hemos podido guardar tu aceptación. Inténtalo de nuevo.",
    },
    otherDocuments: "Otros documentos legales",
    contact: "Contacto",
    notFound: {
      title: "Página no encontrada",
      message: "Este documento legal no existe.",
    },
    documents: {
      "legal-notice": {
        title: "Aviso legal",
        sections: {
          owner: {
            title: "Quién está detrás de Wishin",
            body: `Wishin es un proyecto personal y sin ánimo de lucro creado y gestionado por {{ownerName}}, a título particular.

Contacto: {{contactEmail}}

Wishin es gratuito, no muestra publicidad ni obtiene ingresos, así que no constituye una actividad económica. Si eso cambiara, este aviso se actualizaría antes con los datos que exige la ley.`,
          },
          purpose: {
            title: "Qué es Wishin",
            body: `Wishin te permite crear listas de deseos y compartirlas con un enlace. Las personas con las que las compartes pueden marcar regalos como comprados, para que nadie regale lo mismo dos veces. Próximamente también podrán reservarlos.

Wishin está en pleno desarrollo y se ofrece como demo pública: las funciones pueden cambiar y puede haber errores o interrupciones. Te pedimos que no lo uses como único sitio donde guardas información que te importe.`,
          },
          terms: {
            title: "Uso de Wishin",
            body: `Al usar Wishin te comprometes a:
- Dar información veraz al crear tu cuenta y mantener tu contraseña a salvo.
- Usar Wishin de forma lícita, sin publicar contenido ofensivo, que vulnere derechos de terceros o que incluya datos personales de otras personas sin su consentimiento.
- No intentar acceder a los datos de otros usuarios ni interferir en el servicio.

El contenido que añades (textos, imágenes y enlaces) sigue siendo tuyo. Solo permites que Wishin lo guarde y lo muestre a las personas con las que lo compartes, para que el servicio funcione. El contenido que incumpla estas normas podrá retirarse, y las cuentas implicadas, cerrarse.`,
          },
          liability: {
            title: "Responsabilidad",
            body: `Wishin se ofrece tal cual, de forma gratuita y sin garantía de que esté siempre disponible. Wishin no es una tienda: no vende nada ni gestiona pagos. Los enlaces a otras webs, como la tienda de un regalo, los añaden los usuarios, y Wishin no se hace responsable de su contenido ni de las compras que hagas en ellas.

Si encuentras contenido que crees que es ilícito, escribe a {{contactEmail}}: se revisará y, si procede, se retirará.`,
          },
          law: {
            title: "Legislación aplicable",
            body: "Este aviso se rige por la legislación española. Si actúas como consumidor, esto no te quita la protección que te da la ley de tu país de residencia.",
          },
        },
      },
      privacy: {
        title: "Política de privacidad",
        sections: {
          controller: {
            title: "Quién es responsable de tus datos",
            body: `El tratamiento de tus datos personales es responsabilidad de {{ownerName}}, que gestiona Wishin como proyecto personal y sin ánimo de lucro.

Para cualquier cuestión sobre tus datos, escribe a {{contactEmail}}.`,
          },
          data: {
            title: "Qué datos tratamos",
            body: `Solo los que Wishin necesita para funcionar:
- Cuenta: tu correo electrónico y tu contraseña, que se guarda cifrada de forma irreversible (hash), así que nadie puede leerla. Si entras con Google, Google nos facilita tu correo y el nombre de tu cuenta de Google.
- Aceptación del aviso legal: la versión que aceptaste y cuándo, para poder acreditarlo.
- Perfil: tu nombre de usuario y, si la añades, tu foto de perfil.
- Listas de deseos: las listas y regalos que creas, con sus descripciones, precios, enlaces e imágenes.
- Compras: los regalos que marcas como comprados en listas de otras personas. Para que puedas hacerlo sin cuenta, Wishin crea una sesión de invitado anónima que no está vinculada a tu identidad.
- Datos técnicos: para mantener tu sesión y proteger el servicio, nuestro proveedor de alojamiento registra datos de tus sesiones, como la dirección IP, el dispositivo y el navegador.
- Informes de errores: cuando algo falla, se envía un informe con tu ID de usuario (nunca tu correo ni tu nombre), tu dispositivo y navegador, y los pasos que llevaron al error. En la app móvil también puede incluir una grabación de la pantalla en la que se ocultan todos los textos e imágenes; la web nunca graba la pantalla.

No usamos tus datos para publicidad, no elaboramos perfiles sobre ti y nunca los vendemos.`,
          },
          visibility: {
            title: "Quién puede ver tu contenido",
            body: `- Tu lista la puede ver cualquiera que tenga su enlace, junto con tu nombre de usuario y tu foto de perfil. Próximamente podrás crear listas privadas, que solo verás tú.
- Cuando alguien marca como comprado un regalo de tu lista, Wishin no te dice quién ha sido, para mantener la sorpresa.

Tenlo en cuenta antes de añadir algo personal a una lista que compartas.`,
          },
          purposes: {
            title: "Para qué los tratamos",
            body: `- Para prestarte el servicio (tu cuenta y tus listas, compartirlas y marcar regalos como comprados), porque es necesario para darte el servicio que pides (artículo 6.1.b del RGPD).
- Para mantener Wishin seguro y corregir errores, por nuestro interés legítimo en que el servicio funcione de forma correcta y segura (artículo 6.1.f del RGPD). Los informes de errores están pensados para contener los mínimos datos posibles.
- Para responder a tus mensajes y solicitudes, también cuando ejerces tus derechos (artículos 6.1.b y 6.1.c del RGPD).

Wishin no toma decisiones automatizadas con efectos jurídicos sobre ti.`,
          },
          recipients: {
            title: "Con quién los compartimos",
            body: `Wishin se apoya en estos proveedores, que solo tratan tus datos por cuenta nuestra y siguiendo nuestras instrucciones:
- Appwrite (Appwrite Cloud): alojamiento, base de datos, almacenamiento de archivos e inicio de sesión. Tus datos se guardan en Frankfurt (Alemania).
- Sentry (Functional Software, Inc.): informes de errores, almacenados en la Unión Europea.

Si entras con Google, Google actúa como responsable independiente, según su propia política de privacidad.

Algunas de estas empresas tienen su sede fuera del Espacio Económico Europeo. Si alguna vez accedieran a tus datos desde allí, la transferencia está amparada por las garantías del RGPD, como el Marco de Privacidad de Datos UE-EE. UU. o las cláusulas contractuales tipo de la Comisión Europea.

Solo cederemos tus datos a autoridades públicas cuando la ley lo exija.`,
          },
          retention: {
            title: "Cuánto tiempo los conservamos",
            body: `- Cuenta, perfil y listas: mientras tu cuenta exista. Cuando la eliminas, los borramos en un plazo máximo de un mes.
- Compras que marcaste en listas de otras personas: al eliminar tu cuenta se desvinculan de ella. Esas listas siguen siendo correctas, sin ningún dato que te identifique.
- Informes de errores: hasta 90 días.
- Mensajes que nos envías: el tiempo necesario para atenderlos.

Las copias de seguridad de nuestros proveedores pueden conservar una copia durante un breve periodo adicional, hasta que se sobrescriben.`,
          },
          rights: {
            title: "Tus derechos",
            body: `Puedes acceder a tus datos, rectificarlos, suprimirlos, oponerte a su tratamiento o pedir que lo limitemos, y obtener una copia en un formato portable.

Puedes cambiar tu nombre de usuario, tu foto de perfil y tus listas cuando quieras desde la app. Para eliminar tu cuenta o ejercer cualquier otro derecho, escribe a {{contactEmail}} desde el correo de tu cuenta, para que podamos comprobar que la solicitud es tuya. Te responderemos en un plazo máximo de un mes.

Si crees que no hemos tratado bien tus datos, puedes presentar una reclamación ante la Agencia Española de Protección de Datos (www.aepd.es) o ante la autoridad de tu país.`,
          },
          minors: {
            title: "Edad mínima",
            body: "Necesitas tener al menos 14 años para crear una cuenta. Si sabemos que una cuenta pertenece a alguien más joven, la eliminaremos.",
          },
          security: {
            title: "Seguridad",
            body: `- Toda la comunicación con Wishin va cifrada (HTTPS).
- Las contraseñas se guardan cifradas de forma irreversible (hash), así que nadie puede leerlas.
- Cada lista, regalo e imagen tiene permisos que controlan quién puede verlo o modificarlo.
- Los informes de errores solo te identifican por tu ID de usuario, y las grabaciones de pantalla de la app móvil ocultan todos los textos e imágenes.

Ningún sistema es completamente seguro. Si una brecha de seguridad pusiera en riesgo tus datos, lo notificaríamos a la autoridad de protección de datos y, cuando la ley lo exija, a ti.`,
          },
          changes: {
            title: "Cambios en esta política",
            body: "Si esta política cambia, publicaremos la nueva versión en esta página con su fecha. Si el cambio es importante, también te avisaremos en la app o por correo.",
          },
        },
      },
      cookies: {
        title: "Política de cookies",
        sections: {
          what: {
            title: "Qué son las cookies",
            body: "Las cookies son pequeños archivos que una web guarda en tu navegador. Las webs también pueden guardar información en tu navegador de otras formas parecidas, como el almacenamiento local. Esta política las cubre todas.",
          },
          used: {
            title: "Qué usa Wishin",
            body: `Wishin solo usa el almacenamiento técnico que necesita para funcionar. No usa cookies de analítica ni de publicidad, y no te sigue por otras webs:
- Sesión (una cookie de nuestro proveedor de inicio de sesión y la entrada "cookieFallback" del almacenamiento local): mantiene tu sesión iniciada. Dura hasta que cierras sesión o la sesión caduca.
- Compra pendiente ("wishin.pendingPurchase" en el almacenamiento de sesión): recuerda el regalo que estabas comprando mientras inicias sesión, para que no tengas que empezar de nuevo. Se borra al cerrar la pestaña.
- Aceptación pendiente del registro ("wishin.pendingLegalAcceptance" en el almacenamiento de sesión): recuerda que marcaste las casillas del registro hasta que tu cuenta existe, para no preguntarte dos veces. Deja de valer a los 15 minutos, y se borra al usarse o al cerrar la pestaña.

La app móvil guarda tu sesión en tu dispositivo. Cuando ocurre un error, también guarda una grabación de los momentos anteriores, con todos los textos e imágenes ocultos, para enviarla con el informe de errores.`,
          },
          thirdParties: {
            title: "Servicios de terceros",
            body: "Wishin sirve sus propias fuentes y estilos, así que visitarlo no te conecta con otros servicios. Si entras con Google, lo haces en la página de Google, que usa sus propias cookies según sus políticas.",
          },
          manage: {
            title: "Cómo borrarlas",
            body: "Puedes borrar esta información cuando quieras cerrando sesión o desde la configuración de tu navegador. Si lo haces, se cerrará tu sesión en Wishin.",
          },
        },
      },
    },
  },
};
