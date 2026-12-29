declare const joplin: any;
const ToolbarButtonLocation = {
	EditorToolbar: 'editorToolbar',
};

function escapeHtml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

joplin.plugins.register({
	onStart: async function () {
		const dialog = await joplin.views.dialogs.create('textEncryptDialog');
		await joplin.views.dialogs.setButtons(dialog, [
	{ id: 'ok', title: 'Aplicar / Cerrar' }
]);

		await joplin.views.dialogs.addScript(dialog, './dialog.js');

		await joplin.commands.register({
			name: 'toggleTextEncrypt',
			label: 'Cifrar / Descifrar texto',
			iconName: 'fas fa-lock',
			execute: async () => {
				const selectedText: string = await joplin.commands.execute('selectedText');

				if (selectedText && selectedText.trim().length > 0) {
					if (selectedText.startsWith('🔒[') && selectedText.endsWith(']🔒')) {
						await runDecrypt(dialog, selectedText, true);
					} else {
						await runEncrypt(dialog, selectedText);
					}
				} else {
					const note = await joplin.workspace.selectedNote();
					if (!note) return;

					const body: string = note.body || '';
					const regex = /🔒\[([A-Za-z0-9+/=]+)\]🔒/g;
					const matches = [...body.matchAll(regex)];

					if (matches.length === 0) {
						await joplin.views.dialogs.setHtml(
							dialog,
							`<form name="f" style="font-family:sans-serif;padding:12px;">
								<h3 style="margin-top:0;">🔒 Cifrado de texto</h3>
								<p>Selecciona primero el texto que quieres cifrar, o toca sobre un bloque 🔒[...]🔒 ya cifrado.</p>
								<button type="submit" style="padding:10px 18px;border:none;border-radius:6px;background:#2d6cdf;color:white;font-weight:bold;">Entendido</button>
							</form>`
						);
						await joplin.views.dialogs.open(dialog);
						return;
					}

					let targetMatch = matches[0][0];
					if (matches.length > 1) {
						try {
							const cursor = await joplin.commands.execute('editor.execCommand', { name: 'getCursor' });
							if (cursor && typeof cursor.line === 'number') {
								const lines = body.split('\n');
								const lineMatch = (lines[cursor.line] || '').match(/🔒\[([A-Za-z0-9+/=]+)\]🔒/);
								if (lineMatch) targetMatch = lineMatch[0];
							}
						} catch (e) {}
					}

					await runDecrypt(dialog, targetMatch, false);
				}
			},
		});

		await joplin.views.toolbarButtons.create(
			'btnToggleTextEncrypt',
			'toggleTextEncrypt',
			ToolbarButtonLocation.EditorToolbar
		);
	},
});

async function runEncrypt(dialog: string, plainText: string) {
	await joplin.views.dialogs.setHtml(
		dialog,
		`<form id="mainForm" name="mainForm" style="font-family:sans-serif;padding:10px;">
			<h3 style="margin-top:0;">🔒 Cifrar selección (AES-256)</h3>
			<input id="plainIn" type="hidden" value="${escapeHtml(plainText)}" />
			<input id="actionOut" name="actionOut" type="hidden" value="cancel" />
			<input id="cipherOut" name="cipherOut" type="hidden" value="" />
			<input id="pwd1" type="password" placeholder="Contraseña" style="width:100%;box-sizing:border-box;padding:10px;margin-bottom:8px;border-radius:6px;border:1px solid #888;font-size:16px;" />
			<input id="pwd2" type="password" placeholder="Repite la contraseña" style="width:100%;box-sizing:border-box;padding:10px;margin-bottom:6px;border-radius:6px;border:1px solid #888;font-size:16px;" />
			<div id="err" style="color:#e53935;font-size:13px;min-height:18px;margin-bottom:8px;"></div>
			<div style="display:flex;gap:10px;justify-content:flex-end;">
				<button id="btnCancel" type="button" style="padding:10px 14px;border:1px solid #888;border-radius:6px;background:transparent;font-size:15px;">Cancelar</button>
				<button id="btnEncrypt" type="button" style="padding:10px 16px;border:none;border-radius:6px;background:#2e7d32;color:white;font-weight:bold;font-size:15px;">Cifrar</button>
				<button id="realSubmit" type="submit" style="display:none;"></button>
			</div>
		</form>`
	);

	const res = await joplin.views.dialogs.open(dialog);
	const form = res && res.formData && res.formData.mainForm;
	if (form && form.actionOut === 'encrypted' && form.cipherOut) {
		await joplin.commands.execute('replaceSelection', form.cipherOut);
	}
}

async function runDecrypt(dialog: string, cipherBlock: string, wasSelected: boolean) {
	await joplin.views.dialogs.setHtml(
		dialog,
		`<form id="mainForm" name="mainForm" style="font-family:sans-serif;padding:10px;">
			<h3 style="margin-top:0;">🔓 Descifrar contenido</h3>
			<input id="cipherIn" type="hidden" value="${escapeHtml(cipherBlock)}" />
			<input id="actionOut" name="actionOut" type="hidden" value="close" />
			<input id="plainOut" name="plainOut" type="hidden" value="" />
			<div id="stepPwd">
				<input id="pwd" type="password" placeholder="Contraseña" style="width:100%;box-sizing:border-box;padding:10px;margin-bottom:8px;border-radius:6px;border:1px solid #888;font-size:16px;" />
				<div id="err" style="color:#e53935;font-size:13px;min-height:18px;margin-bottom:8px;"></div>
				<div style="display:flex;gap:10px;justify-content:flex-end;">
					<button id="btnCancel" type="button" style="padding:10px 14px;border:1px solid #888;border-radius:6px;background:transparent;font-size:15px;">Cancelar</button>
					<button id="btnDecrypt" type="button" style="padding:10px 16px;border:none;border-radius:6px;background:#2d6cdf;color:white;font-weight:bold;font-size:15px;">Ver texto</button>
				</div>
			</div>
			<div id="stepResult" style="display:none;">
				<div id="plainBox" style="padding:10px;border-radius:6px;background:rgba(128,128,128,0.15);border:1px solid #888;font-family:monospace;font-size:15px;word-break:break-all;user-select:all;margin-bottom:12px;"></div>
				<div style="display:flex;flex-direction:column;gap:8px;">
					<button id="btnCloseKeep" type="button" style="padding:10px;border:none;border-radius:6px;background:#2d6cdf;color:white;font-weight:bold;font-size:15px;">Cerrar (mantener cifrado)</button>
					<button id="btnPermanent" type="button" style="padding:10px;border:1px solid #d32f2f;border-radius:6px;background:transparent;color:#e53935;font-weight:bold;font-size:14px;">Descodificar permanentemente</button>
					<button id="realSubmit" type="submit" style="display:none;"></button>
				</div>
			</div>
		</form>`
	);

	const res = await joplin.views.dialogs.open(dialog);
	const form = res && res.formData && res.formData.mainForm;
	if (form && form.actionOut === 'permanent' && typeof form.plainOut === 'string') {
		if (wasSelected) {
			await joplin.commands.execute('replaceSelection', form.plainOut);
		} else {
			const note = await joplin.workspace.selectedNote();
			if (note && note.body) {
				const newBody = note.body.replace(cipherBlock, form.plainOut);
				await joplin.data.put(['notes', note.id], null, { body: newBody });
			}
		}
	}
}
