// Global error shield for release builds matching IED-APP
if (typeof global !== 'undefined' && global.ErrorUtils) {
  var defaultHandler = global.ErrorUtils.getGlobalHandler && global.ErrorUtils.getGlobalHandler();
  global.ErrorUtils.setGlobalHandler(function (error, isFatal) {
    console.warn('Safely intercepted global error [isFatal=' + isFatal + ']:', error);
    if (!__DEV__) {
      return;
    }
    if (defaultHandler) {
      defaultHandler(error, isFatal);
    }
  });
}

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => App);
