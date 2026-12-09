// Fælles for scripts, der spørger om en adgangskode (user:create og user:password).
import { stdin, stdout } from 'node:process';

// Spørger om en adgangskode uden at vise den på skærmen.
// Terminalen sættes i "raw mode", så vi selv modtager hvert tastetryk og intet bliver vist.
export function askHidden(question) {
  return new Promise((resolve) => {
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();

    let value = '';
    // Holder op med at læse tastaturet og gør terminalen normal igen.
    const stop = () => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
    };

    // Læser det, der bliver skrevet. Enter afslutter, og backspace sletter.
    function onData(chunk) {
      for (const char of chunk) {
        // Det mest sandsynlige først: et almindeligt tegn.
        if (char >= ' ' && char !== '\u007f') {
          value += char;
        } else if (char === '\r' || char === '\n') {
          stop();
          resolve(value);
          return;
        } else if (char === '\u007f' || char === '\b') {
          value = value.slice(0, -1);
        } else if (char === '\u0003') {
          // Ctrl+C
          stop();
          process.exit(130);
        }
      }
    }

    stdin.on('data', onData);
  });
}

