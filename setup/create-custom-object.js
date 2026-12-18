// One-time setup for the practicum test account (run with: npm run setup)
// Creates the Pets custom object (name, species, age), associates it with contacts,
// adds three sample records and links each one to a sample contact.
require('dotenv').config();
const axios = require('axios');

const api = axios.create({
    baseURL: 'https://api.hubapi.com',
    headers: {
        Authorization: `Bearer ${process.env.PRIVATE_APP_ACCESS}`,
        'Content-Type': 'application/json'
    }
});

const schema = {
    name: 'pets',
    labels: { singular: 'Pet', plural: 'Pets' },
    primaryDisplayProperty: 'name',
    requiredProperties: ['name'],
    searchableProperties: ['name', 'species'],
    secondaryDisplayProperties: ['species'],
    properties: [
        { name: 'name', label: 'Name', type: 'string', fieldType: 'text' },
        { name: 'species', label: 'Species', type: 'string', fieldType: 'text' },
        { name: 'age', label: 'Age', type: 'number', fieldType: 'number' }
    ],
    associatedObjects: ['CONTACT']
};

const pets = [
    { name: 'Biscuit', species: 'Dog', age: '4' },
    { name: 'Mochi', species: 'Cat', age: '2' },
    { name: 'Kiwi', species: 'Parrot', age: '7' }
];

async function getOrCreateSchema() {
    const existing = (await api.get('/crm/v3/schemas')).data.results.find(s => s.name === 'pets');
    if (existing) {
        console.log('Pets custom object already exists');
        return existing;
    }
    const created = (await api.post('/crm/v3/schemas', schema)).data;
    console.log('Created the Pets custom object');
    return created;
}

async function getOrCreateContact() {
    const email = 'pet.owner@example.com';
    try {
        return (await api.get(`/crm/v3/objects/contacts/${email}?idProperty=email`)).data;
    } catch (err) {
        if (!err.response || err.response.status !== 404) throw err;
        return (await api.post('/crm/v3/objects/contacts', {
            properties: { email, firstname: 'Pet', lastname: 'Owner' }
        })).data;
    }
}

(async () => {
    try {
        const pet = await getOrCreateSchema();
        const contact = await getOrCreateContact();

        for (const properties of pets) {
            const record = (await api.post(`/crm/v3/objects/${pet.objectTypeId}`, { properties })).data;
            await api.put(`/crm/v4/objects/${pet.objectTypeId}/${record.id}/associations/default/contacts/${contact.id}`);
            console.log(`Created ${properties.name} (id ${record.id}) and associated it with contact ${contact.id}`);
        }

        const portalId = pet.objectTypeId && (await api.get('/account-info/v3/details').catch(() => ({ data: {} }))).data.portalId;
        console.log('\nPut this in your .env file:');
        console.log(`CUSTOM_OBJECT_TYPE=${pet.objectTypeId}`);
        if (portalId) {
            console.log('\nPut this link in your README:');
            console.log(`https://app.hubspot.com/contacts/${portalId}/objects/${pet.objectTypeId}/views/all/list`);
        }
    } catch (err) {
        console.error(err.response ? JSON.stringify(err.response.data, null, 2) : err.message);
        process.exit(1);
    }
})();
