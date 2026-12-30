const UserModel = require('../model/userModel');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

async function getUsers(req, res) {
    try {
        const users = await UserModel.getAllUsers();
        return res.status(200).json({
            message: 'List of Users',
            data: users,
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function createUser(req, res) {
    try {
        const {
            username,
            password_hash,
            full_name,
            name_kh,
            name_en,
            email,
            phone,
            role,
            status,
            image: bodyImage,
        } = req.body || {};

        const finalFullName = full_name || name_kh || name_en;

        if (!username || !password_hash || !finalFullName) {
            return res.status(400).json({
                message: 'username, password_hash, and full_name (or name_kh/name_en) are required',
            });
        }

        // បើ upload តាម multer យក req.file.filename បើអត់ទេយកពី req.body.image
        const image = req.file ? `/assets/users/${req.file.filename}` : (bodyImage || null);

        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password_hash, saltRounds);

        const result = await UserModel.createUser({
            username,
            password_hash: hashedPassword,
            full_name: finalFullName,
            name_kh: name_kh || null,
            name_en: name_en || null,
            email: email || null,
            image,
            phone: phone || null,
            role: role || 'admin',
            status: status || 'active',
        });

        return res.status(201).json({
            message: 'User created successfully',
            data: {
                user_id: result.insertId,
                username,
                full_name: finalFullName,
                name_kh: name_kh || null,
                name_en: name_en || null,
                email: email || null,
                image,
                phone: phone || null,
                role: role || 'admin',
                status: status || 'active',
            },
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (req.file?.filename) {
            UserModel.removeUserImageFile(req.file.filename);
        }

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Username or email already exists',
            });
        }

        if (err.code === 'ER_BAD_NULL_ERROR') {
            return res.status(400).json({
                message: 'Required database field is missing',
            });
        }

        if (err.code === 'WARN_DATA_TRUNCATED' || err.code === 'ER_DATA_TOO_LONG') {
            return res.status(400).json({
                message: 'Invalid value for role/status or data is too long',
            });
        }

        if (err.code === 'ER_NO_SUCH_TABLE') {
            return res.status(500).json({
                message: 'Database table "users" not found',
            });
        }

        if (err.code === 'ECONNREFUSED' || err.code === 'PROTOCOL_CONNECTION_LOST') {
            return res.status(503).json({
                message: 'Database connection failed. Please check MySQL/WAMP server.',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function updateUser(req, res) {
    try {
        const user_id = req.params.id;
        const {
            username,
            password_hash,
            full_name,
            name_kh,
            name_en,
            email,
            phone,
            role,
            status,
            image: bodyImage,
        } = req.body || {};

        const existingUser = await UserModel.getUserById(user_id);
        if (!existingUser) {
            if (req.file?.filename) {
                UserModel.removeUserImageFile(req.file.filename);
            }
            return res.status(404).json({
                message: 'User not found',
            });
        }

        let hashedPassword = null;
        if (password_hash) {
            hashedPassword = await bcrypt.hash(password_hash, 10);
        }

        // កំណត់ image: បើមាន upload ថ្មី -> ប្រើថ្មី, បើផ្ញើ bodyImage -> ប្រើ bodyImage, បើអត់ទេ -> រក្សារូបចាស់
        let finalImage = existingUser.image;
        if (req.file) {
            finalImage = `/assets/users/${req.file.filename}`;
        } else if (bodyImage !== undefined) {
            finalImage = bodyImage || null;
        }

        const updatedData = {
            user_id,
            username: username || existingUser.username,
            password_hash: hashedPassword,
            full_name: full_name || existingUser.full_name,
            name_kh: name_kh !== undefined ? (name_kh || null) : existingUser.name_kh,
            name_en: name_en !== undefined ? (name_en || null) : existingUser.name_en,
            email: email !== undefined ? (email || null) : existingUser.email,
            image: finalImage,
            phone: phone !== undefined ? (phone || null) : existingUser.phone,
            role: role || existingUser.role,
            status: status || existingUser.status,
        };

        await UserModel.updateUser(updatedData);

        return res.status(200).json({
            message: 'User updated successfully',
            data: {
                user_id: Number(user_id),
                username: updatedData.username,
                full_name: updatedData.full_name,
                name_kh: updatedData.name_kh,
                name_en: updatedData.name_en,
                email: updatedData.email,
                image: updatedData.image,
                phone: updatedData.phone,
                role: updatedData.role,
                status: updatedData.status,
            },
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (req.file?.filename) {
            UserModel.removeUserImageFile(req.file.filename);
        }

        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Username or email already exists',
            });
        }

        if (err.code === 'WARN_DATA_TRUNCATED' || err.code === 'ER_DATA_TOO_LONG') {
            return res.status(400).json({
                message: 'Invalid value for role/status or data is too long',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function deleteUser(req, res) {
    try {
        const { id } = req.params;

        const existingUser = await UserModel.getUserById(id);
        if (!existingUser) {
            return res.status(404).json({
                message: 'User not found',
            });
        }

        await UserModel.deleteUser({ id });

        return res.status(200).json({
            message: 'User deleted successfully',
            id: Number(id),
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);

        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: 'Cannot delete user because it is referenced by other records',
            });
        }

        if (err.code === 'ECONNREFUSED' || err.code === 'PROTOCOL_CONNECTION_LOST') {
            return res.status(503).json({
                message: 'Database connection failed. Please check MySQL/WAMP server.',
            });
        }

        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

async function loginUser(req, res) {
    try {
        const { username, password } = req.body || {};

        if (!username || !password) {
            return res.status(400).json({
                message: 'username and password are required',
            });
        }
        const user = await UserModel.getUserByUsername(username);
        if (!user) {
            return res.status(401).json({
                message: 'Invalid username or password',
            });
        }
        if (user.status && user.status !== 'active') {
            return res.status(403).json({
                message: 'This account is inactive',
            });
        }
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({
                message: 'Invalid username or password',
            });
        }
        // បង្កើត JWT Token
        const token = jwt.sign(
            {
                id: user.id,
                username: user.username,
                role: user.role,
            },
            process.env.JWT_SECRET || 'rental_room_secret_key',
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );

        return res.status(200).json({
            message: 'Login successful',
            data: {
                token,
                user: {
                    id: user.id,
                    username: user.username,
                    full_name: user.full_name,
                    name_kh: user.name_kh,
                    name_en: user.name_en,
                    email: user.email,
                    image: user.image,
                    phone: user.phone,
                    role: user.role,
                    status: user.status,
                    created_at: user.created_at,
                },
            },
        });
    } catch (err) {
        console.error('SQL/Server Error:', err.code, err.sqlMessage || err.message);
        return res.status(500).json({
            message: 'Server Error',
        });
    }
}

module.exports = {
    getUsers,
    createUser,
    updateUser,
    deleteUser,
    loginUser,
};