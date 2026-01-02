# 📱 Smart Student Mobile

Versión móvil de Smart Student, construida con **Capacitor** para iOS y Android.

## 🚀 Configuración Inicial

### Requisitos
- Node.js 18+
- npm 9+
- Android Studio (para Android)
- Xcode (para iOS, solo en Mac)

### Instalación

```bash
# Instalar dependencias
npm install

# Construir y sincronizar
npm run mobile:build
```

## 📱 Desarrollo

### Scripts Disponibles

| Comando | Descripción |
|---------|-------------|
| `npm run dev` | Servidor de desarrollo web (puerto 9002) |
| `npm run build` | Build de producción |
| `npm run mobile:build` | Build + Sync con plataformas móviles |
| `npm run mobile:sync` | Sincronizar cambios con plataformas |
| `npm run mobile:android` | Abrir proyecto en Android Studio |
| `npm run mobile:ios` | Abrir proyecto en Xcode |

### Desarrollo para Android

1. Build el proyecto:
```bash
npm run mobile:build
```

2. Abre Android Studio:
```bash
npm run mobile:android
```

3. Ejecuta en emulador o dispositivo desde Android Studio.

### Desarrollo para iOS (solo Mac)

1. Build el proyecto:
```bash
npm run mobile:build
```

2. Abre Xcode:
```bash
npm run mobile:ios
```

3. Ejecuta en simulador o dispositivo desde Xcode.

## 🔧 Configuración

### Capacitor Config (`capacitor.config.ts`)

```typescript
const config: CapacitorConfig = {
  appId: "com.smartstudent.app",
  appName: "Smart Student",
  webDir: "out",
  server: {
    androidScheme: "https",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: "#4F46E5",
    },
  },
};
```

### Variables de Entorno

Crea un archivo `.env.local` con:

```env
# Firebase (opcional)
NEXT_PUBLIC_FIREBASE_API_KEY=tu_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=tu_auth_domain
NEXT_PUBLIC_FIREBASE_PROJECT_ID=tu_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=tu_storage_bucket
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=tu_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=tu_app_id
```

## 📦 Plugins Instalados

- `@capacitor/app` - Eventos de la app
- `@capacitor/haptics` - Vibración
- `@capacitor/keyboard` - Control del teclado
- `@capacitor/preferences` - Almacenamiento local
- `@capacitor/splash-screen` - Pantalla de carga
- `@capacitor/status-bar` - Barra de estado

## 🎨 Personalización

### Iconos y Splash Screen

1. Coloca tus iconos en:
   - `android/app/src/main/res/` (múltiples tamaños)
   - `ios/App/App/Assets.xcassets/`

2. Usa herramientas como [capacitor-assets](https://github.com/ionic-team/capacitor-assets):
```bash
npx @capacitor/assets generate
```

### Colores del Tema

Edita los colores en `capacitor.config.ts`:
- `backgroundColor` - Color de fondo del splash
- `spinnerColor` - Color del spinner de carga

## 🔄 Flujo de Trabajo

```
1. Edita código en /src
2. npm run build        # Build Next.js
3. npx cap sync         # Sincroniza con plataformas
4. Prueba en emulador/dispositivo
```

## 📋 Estructura del Proyecto

```
smart-student-mobile/
├── android/            # Proyecto Android nativo
├── ios/                # Proyecto iOS nativo
├── out/                # Build estático (generado)
├── src/                # Código fuente
│   ├── app/            # Páginas Next.js
│   ├── components/     # Componentes React
│   ├── lib/            # Utilidades
│   └── actions/        # Acciones (stubs para móvil)
├── capacitor.config.ts # Config de Capacitor
├── next.config.js      # Config de Next.js
└── package.json
```

## ⚠️ Notas Importantes

1. **API Routes**: Las rutas API de Next.js no funcionan en la versión móvil. 
   Las funciones de IA usan stubs que puedes conectar a una API externa.

2. **Server Actions**: No disponibles en exportación estática. 
   Usa llamadas HTTP a APIs externas.

3. **Firebase**: Funciona directamente desde el cliente en la app móvil.

## 📱 Publicación

### Google Play Store
1. Genera APK/AAB desde Android Studio
2. Crea cuenta de desarrollador en Google Play Console
3. Sube y publica

### Apple App Store
1. Genera IPA desde Xcode
2. Crea cuenta de desarrollador en Apple Developer
3. Usa App Store Connect para publicar

---

Basado en [SMART STUDENT Web](https://github.com/jorgechiletrading26-source/elias_v14)

