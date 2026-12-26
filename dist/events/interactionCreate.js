"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onInteractionCreate = onInteractionCreate;
async function onInteractionCreate(interaction, client) {
    if (interaction.isAutocomplete()) {
        await client.commandHandler.handleAutocomplete(interaction);
        return;
    }
    if (interaction.isChatInputCommand()) {
        await client.commandHandler.handle(interaction);
    }
}
//# sourceMappingURL=interactionCreate.js.map