declare const joplin: any;
const ToolbarButtonLocation = {
	EditorToolbar: 'editorToolbar',
};

joplin.plugins.register({
	onStart: async function () {
		const dialog = await joplin.views.dialogs.create('textEncryptDialog');
		await joplin.views.dialogs.setButtons(dialog, []);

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
								<h3>🔒 Cifrado de texto</h3>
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
	const encoded = Buffer.from(plainText, 'utf8').toString('base64');
	await joplin.views.dialogs.setHtml(
		dialog,
		`<iframe src="encrypt.html?data=${encodeURIComponent(encoded)}" style="width:100%;height:260px;border:none;"></iframe>`
	);
	// Nota: usamos inputs ocultos sincronizados con el iframe para enviar el resultado al form nativo del diálogo
	await joplin.views.dialogs.setHtml(
		dialog,
		`<form id="mainForm" name="mainForm">
			<input id="actionOut" name="actionOut" type="hidden" value="cancel" />
			<input id="cipherOut" name="cipherOut" type="hidden" value="" />
			<iframe id="frame" src="encrypt.html?data=${encodeURIComponent(encoded)}" style="width:100%;height:250px;border:none;"></iframe>
		</form>
		<script>
			window.addEventListener('message', function(e) {
				if (e.data && e.data.type === 'encryptDone') {
					document.getElementById('actionOut').value = e.data.action;
					document.getElementById('cipherOut').value = e.data.cipher || '';
					document.getElementById('mainForm').submit();
				}
			});
		</script>`
	);

	const res = await joplin.views.dialogs.open(dialog);
	const form = res && res.formData && res.formData.mainForm;
	if (form && form.actionOut === 'encrypted' && form.cipherOut) {
		await joplin.commands.execute('replaceSelection', form.cipherOut);
	}
}

async function runDecrypt(dialog: string, cipherBlock: string, wasSelected: boolean) {
	const encoded = Buffer.from(cipherBlock, 'utf8').toString('base64');
	await joplin.views.dialogs.setHtml(
		dialog,
		`<form id="mainForm" name="mainForm">
			<input id="actionOut" name="actionOut" type="hidden" value="close" />
			<input id="plainOut" name="plainOut" type="hidden" value="" />
			<iframe id="frame" src="decrypt.html?data=${encodeURIComponent(encoded)}" style="width:100%;height:270px;border:none;"></iframe>
		</form>
		<script>
			window.addEventListener('message', function(e) {
				if (e.data && e.data.type === 'decryptDone') {
					document.getElementById('actionOut').value = e.data.action;
					document.getElementById('plainOut').value = e.data.plain || '';
					document.getElementById('mainForm').submit();
				}
			});
		</script>`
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
