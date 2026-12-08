# Shared content foundation

`data.json` is a framework- and ODS-independent, editable source for fictional service content. Its English and French sample strings are provisional copies of the existing mock fixtures, not approved production translations. `pageCopy` is initially empty; each entry is a key with non-blank `en` and `fr` strings.

Programs, categories, locations, notices and donation options retain separate English and French text. `home.categoryIds` is ordered, `home.featuredProgramId` is a program ID or `null`, and each notice has an `active` flag. Program `cost` may be fractional; donation presets are positive whole dollars and remain suggestions.

Run `pnpm lint:content` to validate the dataset and `pnpm test:content` to exercise the validator. Root `pnpm lint` and `pnpm test:unit` also run these checks. Validation requires both translations, checks the content shape, unique identifiers and unambiguous program slugs, references and home selections, choice values, and at most one active critical notice. Arrays may be empty except for the required one-time and monthly frequencies. The mock API validates the source and generates a typed module before compiling its browser and Node handlers; invalid content fails the build rather than falling back to fixtures.

The content schema mirrors relevant fields of the current API contract but is separate and is not automatically checked for contract drift. The mock projects this source into contract response shapes; the ordered home categories are returned in configured order while the API exposes only `showOnHome`. Apps do not yet bundle shared page copy or assets. Sveltia configuration, asset handling, CMS hosting, publishing and production translation review are not implemented.
