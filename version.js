(function (root) {
  'use strict';

  // Ponto único de verdade para versão da aplicação e identificação do banco
  root.TRAMA_VERSION = '1.0.5';
  root.TRAMA_DB_NAME = 'trama_operations_db';
  root.TRAMA_DB_VERSION = 1;
})(typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : globalThis));
