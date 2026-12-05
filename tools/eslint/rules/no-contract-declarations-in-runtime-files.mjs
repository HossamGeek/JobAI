/**
 * Keep runtime files focused on orchestration. Feature-private interfaces and
 * enums belong in dedicated contract files so they can be reused and tested
 * without coupling contracts to a service, controller, or processor.
 */
const runtimeFilePattern = /\.(service|controller|processor)\.ts$/u;
const testFilePattern = /\.(spec|test)\.ts$/u;

export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow inline interfaces and enums in runtime files',
    },
    schema: [],
    messages: {
      contractDeclaration:
        'Move interfaces and enums out of runtime files into a feature-private contract file (for example interfaces/, enums/, or *.types.ts).',
    },
  },
  create(context) {
    const filename = context.getFilename();
    const normalizedFilename = filename.replaceAll('\\', '/');
    const applies =
      runtimeFilePattern.test(normalizedFilename) && !testFilePattern.test(normalizedFilename);

    if (!applies) {
      return {};
    }

    return {
      TSInterfaceDeclaration(node) {
        context.report({ node, messageId: 'contractDeclaration' });
      },
      TSEnumDeclaration(node) {
        context.report({ node, messageId: 'contractDeclaration' });
      },
    };
  },
};
