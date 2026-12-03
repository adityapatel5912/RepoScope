import pytest
from repo_loader import validate_public_git_url


def test_validate_public_git_url_accepts_github_and_bitbucket():
    assert validate_public_git_url("https://github.com/adityapatel5912/RepoScope.git") == (
        "https://github.com/adityapatel5912/RepoScope"
    )
    assert validate_public_git_url("https://bitbucket.org/atlassian/forge-starter") == (
        "https://bitbucket.org/atlassian/forge-starter"
    )


@pytest.mark.parametrize(
    ("raw_url", "expected"),
    [
        ("https://bitbucket.org/owner/repo.git", "https://bitbucket.org/owner/repo"),
        ("https://bitbucket.org/owner/repo/", "https://bitbucket.org/owner/repo"),
        ("https://bitbucket.org/owner/repo.git/", "https://bitbucket.org/owner/repo"),
        ("https://github.com/owner/repo/", "https://github.com/owner/repo"),
        ("github.com/owner/repo", "https://github.com/owner/repo"),
        ("bitbucket.org/owner/repo.git/", "https://bitbucket.org/owner/repo"),
    ],
)
def test_validate_public_git_url_normalizes_bitbucket_and_github(raw_url, expected):
    assert validate_public_git_url(raw_url) == expected


@pytest.mark.parametrize(
    "bad_url",
    [
        "",
        "   ",
        "file:///etc/passwd",
        "http://127.0.0.1:8000/repo",
        "https://localhost/owner/repo",
        "https://169.254.169.254/latest/meta-data",
        "https://evil.example.com/owner/repo",
        "https://github.com/onlyowner",
        "https://github.com/owner/repo?tab=readme",
        "https://github.com/owner/repo#readme",
        "https://user:pass@github.com/owner/repo",
        "user:pass@github.com/owner/repo",
        "https://github.com/owner/repo/issues/1",
        "https://bitbucket.org/owner/repo/src/main",
        "git@github.com:owner/repo.git",
        "http://github.com/owner/repo",
    ],
)
def test_validate_public_git_url_rejects_unsafe_or_malformed(bad_url):
    with pytest.raises(ValueError):
        validate_public_git_url(bad_url)
