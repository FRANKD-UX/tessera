import type { Penpot } from '@penpot/plugin-types';
import { pluginOrigin } from '../config';
import { connectHost } from './controller';

declare const penpot: Penpot;

// Penpot's public onMessage routes events from the plugin's iframe; it does not pass a MessageEvent.
penpot.ui.onMessage(connectHost(penpot, response => penpot.ui.sendMessage(response, true)));
penpot.ui.open('Tessera M2', `${pluginOrigin}/index.html`, { width: 550, height: 730 });
