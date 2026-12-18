// Preview entry: start the stand-in API before the app's first request.
import { install } from './mock/server';
import { start } from './main';

install();
// The preview frame refuses native dialogs; answer them so flows keep working.
window.confirm = () => true;
window.prompt = () => '';

start();
