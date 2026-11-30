module.exports = function rebaseOdsDemoAssets(source) {
	const { basePath } = this.getOptions();
	// ODS 9.2.2 embeds root-relative theme paths and document-relative shadow-style fonts.
	return source
		.replaceAll('/assets/', `${basePath}/assets/`)
		.replaceAll('../../../fonts/', `${basePath}/assets/fonts/`);
};
