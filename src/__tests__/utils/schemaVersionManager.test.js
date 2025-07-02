const {
  getSchema,
  migrateData,
  validateWithVersion,
  registerSchema,
  registerMigration
} = require('../../utils/schemaVersionManager');

describe('schemaVersionManager', () => {
  describe('getSchema', () => {
    it('should return null for non-existent version', () => {
      const schema = getSchema('user', '3.0.0');
      
      expect(schema).toBeUndefined();
    });

    it('should return null for empty schema registry', () => {
      const schema = getSchema('nonexistent', '1.0.0');
      
      expect(schema).toBeUndefined();
    });
  });

  describe('migrateData', () => {
    it('should migrate data when migration path exists', () => {
      const mockMigration = jest.fn().mockReturnValue({
        name: 'John',
        migrated: true
      });

      registerMigration('user', '1.0.0', '2.0.0', mockMigration);

      const data = { name: 'John' };
      const result = migrateData('user', data, '1.0.0', '2.0.0');

      expect(result).toEqual({
        name: 'John',
        migrated: true
      });
      expect(mockMigration).toHaveBeenCalledWith(data, '2.0.0');
    });

    it('should throw error when no migration path exists', () => {
      expect(() => {
        migrateData('user', {}, '1.0.0', '99.0.0');
      }).toThrow('No migration path found for user from 1.0.0 to 99.0.0');
    });
  });

  describe('validateWithVersion', () => {
    it('should throw error for non-existent version', () => {
      const data = { name: 'John' };

      expect(() => {
        validateWithVersion('user', data, '99.0.0');
      }).toThrow('Schema not found: user version 99.0.0');
    });
  });
});