#!/bin/bash
# Script para construir la APK de Smart Student
# Este script prepara el proyecto para exportación estática (Capacitor/Android)

set -e

echo "🔧 Preparando build para móvil..."

# Directorio del proyecto
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

# Backup de las carpetas de API (que no funcionan en modo estático)
API_DIR="$PROJECT_DIR/src/app/api"
API_BACKUP="$PROJECT_DIR/.api-backup"

if [ -d "$API_DIR" ]; then
    echo "📦 Respaldando rutas de API..."
    rm -rf "$API_BACKUP"
    mv "$API_DIR" "$API_BACKUP"
fi

# Asegurarse de que next.config.js se use (con output: export)
echo "📝 Usando configuración de exportación estática..."

# Construir la aplicación
echo "🏗️ Construyendo aplicación..."
npm run build

# Restaurar las carpetas de API
if [ -d "$API_BACKUP" ]; then
    echo "📦 Restaurando rutas de API..."
    mv "$API_BACKUP" "$API_DIR"
fi

# Sincronizar con Capacitor
echo "📱 Sincronizando con Capacitor..."
npx cap sync

echo "✅ Build completado!"
echo ""
echo "Para abrir en Android Studio:"
echo "  npx cap open android"
echo ""
echo "Para construir APK directamente:"
echo "  cd android && ./gradlew assembleDebug"
