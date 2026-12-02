/**
 * El projectId de EAS no es secreto, pero cambia según el proyecto Expo.
 * Puede venir del .env local o quedar guardado por `eas init` en app.json.
 */

module.exports = ({ config }) => {
  const projectId =
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ||
    process.env.EAS_PROJECT_ID ||
    config.extra?.eas?.projectId;

  if (!projectId) return config;

  return {
    ...config,
    extra: {
      ...config.extra,
      eas: { ...config.extra?.eas, projectId },
    },
  };
};
